import base64
import json
import os
import site
import sys
import time
from pathlib import Path

root, image, prompt, output = map(Path, sys.argv[1:])
sys.path.insert(0, str(root))
from pm.environments import selected_venv, site_packages
site.addsitedir(str(site_packages(selected_venv(root))))
try:
    from agent.auxiliary_client import resolve_provider_client, CodexAuxiliaryClient
    client, model = resolve_provider_client(provider='openai-codex', model='gpt-6.2-sol', is_vision=True)
    if not isinstance(client, CodexAuxiliaryClient) or model != 'gpt-6.2-sol':
        raise RuntimeError('Unexpected provider/model')
    # Fail closed if a launcher restarts this worker after dispatch.
    marker = output.with_suffix('.started')
    fd = os.open(marker, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    os.close(fd)
    started = time.monotonic()
    result = client.chat.completions.create(model=model, messages=[{'role':'user','content':[{'type':'text','text':prompt.read_text(encoding='utf-8')},{'type':'image_url','image_url':{'url':'data:image/jpeg;base64,'+base64.b64encode(image.read_bytes()).decode('ascii')}}]}],tools=[],timeout=120)
    usage = getattr(result,'usage',None)
    data = {'answer':result.choices[0].message.content,'seconds':round(time.monotonic()-started,2),'tokens':getattr(usage,'total_tokens',None)}
except Exception as exc:
    data = {'error':type(exc).__name__ + '; HTTP status ' + str(getattr(exc,'status_code',None))}
output.write_text(json.dumps(data), encoding='utf-8')
raise SystemExit(1 if 'error' in data else 0)
