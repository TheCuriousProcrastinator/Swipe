"""Host-only source research dispatch, called inside existing runner/backup locks."""
import json
import subprocess
import sys
from pathlib import Path
import runner

MARKER = 'SWIPE_NATIVE_RESULT '

def dispatch():
    if runner.cli('source-pending') is not True:
        return False
    runner.check_safe()
    python = runner.managed_python('research')
    if runner.run(['git','status','--porcelain','--untracked-files=no'],cwd=runner.ROOT).strip():
        raise RuntimeError('Hermes tracked files changed')
    runner.quota()
    runner.check_safe()
    job = runner.cli('source-claim')
    if job is None:
        return False
    request_id = job['requestId']
    try:
        runner.check_safe()
        if runner.cli('source-current',request_id) is not True:
            raise RuntimeError('Source request changed')
        result = subprocess.run([python,'-I','-S','-B',str(Path(__file__).with_name('native_search_worker.py')),'--worker'],
            input=json.dumps(job['query']),text=True,cwd='/tmp',stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=125)
        lines=[s[len(MARKER):] for s in result.stdout.splitlines() if s.startswith(MARKER)]
        if result.returncode or len(lines)!=1:
            raise RuntimeError('Native source request did not complete')
        if runner.cli('source-finish',request_id,'success',data=json.dumps(json.loads(lines[0]))) is not True:
            raise RuntimeError('Source result was not saved')
    except BaseException:
        try: runner.cli('source-finish',request_id,'uncertain',data='null')
        except Exception: pass
        raise
    return True
