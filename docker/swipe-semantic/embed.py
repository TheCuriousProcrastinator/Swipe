"""Offline MiniLM encoder. No listeners, network clients or persistent state."""
import os
import sys
import json
import resource
from pathlib import Path

# Bound a single on-demand process, before importing native libraries.
resource.setrlimit(resource.RLIMIT_CPU, (25, 26))
resource.setrlimit(resource.RLIMIT_AS, (768 * 1024**2, 768 * 1024**2))
for k in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS', 'NUMEXPR_NUM_THREADS'):
    os.environ[k] = '1'
os.environ['TOKENIZERS_PARALLELISM'] = 'false'
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

root = Path(__file__).resolve().parent

def main():
    raw = sys.stdin.buffer.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError('Input too large')
    texts = json.loads(raw)
    if not isinstance(texts, list) or not 1 <= len(texts) <= 1001 or any(not isinstance(t, str) or not t.strip() or len(t) > 4000 for t in texts):
        raise ValueError('Invalid text batch')
    tok = Tokenizer.from_file(str(root / 'tokenizer.json'))
    tok.enable_truncation(max_length=256)
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = 1
    opt.inter_op_num_threads = 1
    opt.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    opt.enable_cpu_mem_arena = False
    session = ort.InferenceSession(str(root / 'model.onnx'), sess_options=opt, providers=['CPUExecutionProvider'])
    inputs = {x.name for x in session.get_inputs()}
    assert {'input_ids', 'attention_mask'} <= inputs <= {'input_ids', 'attention_mask', 'token_type_ids'}
    vectors = []
    for text in texts:
        e = tok.encode(text)
        values = {'input_ids': e.ids, 'attention_mask': e.attention_mask, 'token_type_ids': e.type_ids}
        result = session.run(None, {k: np.array([values[k]], dtype=np.int64) for k in inputs})
        hidden = next((x for x in result if x.ndim == 3 and x.shape[-1] == 384), None)
        assert hidden is not None
        mask = np.array(e.attention_mask, dtype=np.float32)[None, :, None]
        v = (hidden * mask).sum(axis=1)[0] / max(mask.sum(), 1)
        norm = np.linalg.norm(v)
        assert np.isfinite(norm) and norm > 0
        v = v / norm
        assert v.shape == (384,) and np.isfinite(v).all()
        vectors.append(v.tolist())
    json.dump(vectors, sys.stdout, allow_nan=False, separators=(',', ':'))

if __name__ == '__main__':
    main()
