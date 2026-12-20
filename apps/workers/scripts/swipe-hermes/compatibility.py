"""Offline, fail-closed Hermes compatibility checks. No provider calls."""
from pathlib import Path
import subprocess
import sys

# Cache is process-local: never trust approvals across scheduler invocations.
_APPROVED = set()

def validate(root, python, revision, kind):
    root = Path(root)
    key = (str(root), revision, str(python), Path(python).stat().st_mtime_ns, kind)
    if key in _APPROVED:
        return
    result = subprocess.run([python, '-I', '-S', '-B', str(Path(__file__).resolve()), str(root), kind],
                            cwd='/tmp', capture_output=True, text=True, timeout=60)
    if result.returncode or 'SWIPE_COMPAT_OK' not in result.stdout.splitlines():
        raise RuntimeError('Hermes compatibility probe failed')
    _APPROVED.add(key)

def probe(root, kind):
    # Deny network and subprocess execution even during imports.
    def guard(event, args):
        if event.startswith('socket.') or event in ('subprocess.Popen', 'os.system', 'os.posix_spawn', 'os.exec'):
            raise RuntimeError('Offline probe attempted external access')
    sys.addaudithook(guard)
    import inspect
    import site
    sys.path.insert(0, str(root))
    from pm.environments import selected_venv, site_packages
    site.addsitedir(str(site_packages(selected_venv(root))))
    from agent.auxiliary_client import resolve_provider_client
    from agent.codex_responses_adapter import _preflight_codex_api_kwargs
    if kind == 'vision':
        from agent.auxiliary_client import CodexAuxiliaryClient
        from agent.codex_responses_adapter import _chat_messages_to_responses_input
        inspect.signature(resolve_provider_client).bind(provider='openai-codex', model='gpt-6.2-sol', is_vision=True)
        image = 'data:image/jpeg;base64,/9j/2Q=='
        items = _chat_messages_to_responses_input([{'role':'user','content':[{'type':'text','text':'probe'},{'type':'image_url','image_url':{'url':image}}]}])
        kwargs = dict(model='gpt-6.2-sol', input=items, instructions='probe', tools=[], store=False, stream=True)
        out = _preflight_codex_api_kwargs(kwargs, allow_stream=True, sanitize_harmony_tokens=True)
        if not any(part.get('type') == 'input_image' and part.get('image_url') == image for item in out['input'] for part in item.get('content', [])):
            raise RuntimeError('Image conversion changed')
    elif kind == 'research':
        inspect.signature(resolve_provider_client).bind(provider='openai-codex', model='gpt-6.1-sol', raw_codex=True)
        kwargs = dict(model='gpt-6.1-sol', instructions='probe', input=[{'type':'message','role':'user','content':[{'type':'input_text','text':'probe'}]}], tools=[{'type':'web_search'}], store=False, stream=True)
        out = _preflight_codex_api_kwargs(kwargs, allow_stream=True, sanitize_harmony_tokens=True)
        if out.get('tools') != [{'type':'web_search'}]:
            raise RuntimeError('Search tool conversion changed')
    else:
        raise ValueError('Unknown compatibility kind')
    if out.get('model') != kwargs['model'] or out.get('store') is not False:
        raise RuntimeError('Request safety fields changed')

if __name__ == '__main__':
    try:
        probe(Path(sys.argv[1]), sys.argv[2])
        print('SWIPE_COMPAT_OK')
    except Exception as exc:
        print('SWIPE_COMPAT_STOP ' + type(exc).__name__)
        sys.exit(1)
