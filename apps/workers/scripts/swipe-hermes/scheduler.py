#!/usr/bin/env python3
"""Opt-in launchd dispatch. No network listener; one image per tick."""
import argparse
import datetime as dt
import json
import os
import plistlib
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import runner

HOME = Path.home()
STATE = HOME / '.swipe-intelligence'
LABEL = 'local.ninja.swipe-intelligence'
PLIST = HOME / 'Library/LaunchAgents' / (LABEL + '.plist')
DOMAIN = f'gui/{os.getuid()}'
JOB = f'{DOMAIN}/{LABEL}'
PATH = ':'.join([str(HOME / '.local/bin'), str(HOME / '.hermes/hermes-agent/.hermes/bin'),
                 '/opt/homebrew/bin', '/usr/local/bin', str(HOME / '.docker/bin'),
                 '/usr/bin', '/bin', '/usr/sbin', '/sbin'])
INTERVAL = 60


def ensure_state():
    STATE.mkdir(mode=0o700, exist_ok=True)
    st = STATE.lstat()
    if STATE.is_symlink() or not STATE.is_dir() or st.st_uid != os.getuid() or st.st_mode & 0o077:
        raise RuntimeError('Unsafe scheduler state directory')


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            os.fchmod(f.fileno(), 0o600)
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def read_state(name):
    p = STATE / name
    return json.loads(p.read_text()) if p.exists() else {}


def record(status, cooldown=0, problem=False):
    now = time.time()
    # Never persist bookmark IDs, exception messages, recognized text, image data or tokens.
    value = {'status': status, 'at': now, 'local_time': dt.datetime.now().astimezone().isoformat(timespec='seconds'),
             'retry_after': now + cooldown if cooldown else 0}
    data = (json.dumps(value, indent=2) + '\n').encode()
    atomic(STATE / 'last-tick.json', data)
    if status == 'analyzed':
        atomic(STATE / 'last-success.json', data)
    if problem:
        atomic(STATE / 'last-problem.json', data)
    return status


def backup_window(now):
    # Leave headroom before the 04:00 daily/archive jobs; backups also retry at 05:00 and 06:00.
    return 3 * 60 + 40 <= now.hour * 60 + now.minute < 7 * 60


def dispatch():
    if not (STATE / 'enabled').is_file():
        return record('paused')
    if backup_window(dt.datetime.now()):
        return record('backup-window')
    old = read_state('last-tick.json')
    if old.get('retry_after', 0) > time.time():
        return old['status']  # Do not extend the cooldown on each idle launch.
    try:
        with runner.runner_lock(), runner.backup_lock():
            if not (STATE / 'enabled').is_file():
                return record('paused')
            done = runner.analyze(automatic=True)
            return record('source-researched' if done == 'source-researched' else 'analyzed' if done else 'idle')
    except runner.Busy:
        return record('busy')
    except runner.Deferred as e:
        delay = 0 if e.code == 'web-paused' else 900 if e.code in ('quota-low', 'quota-unknown') else 300
        return record(e.code, delay, problem=e.code not in ('quota-low', 'backup-running', 'web-paused'))
    except runner.IndexNeedsRetry:
        return record('saved-index-needs-retry', problem=True)
    except KeyboardInterrupt:
        return record('interrupted-inspect-queue', 300, problem=True)
    except Exception:
        return record('dispatch-error-inspect-queue', 300, problem=True)


def tick():
    ensure_state()
    try:
        with runner.operation_lock(STATE / 'tick.lock', create=True):
            return dispatch()
    except runner.Busy:
        return 'busy'  # Another tick owns the state files; don't overwrite them.


def launchctl(*args, check=True):
    return subprocess.run(['/bin/launchctl', *args], stdin=subprocess.DEVNULL,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=check, timeout=30)


def loaded():
    return launchctl('print', JOB, check=False).returncode == 0


def plist_payload(python, script):
    return {'Label': LABEL, 'ProgramArguments': [str(python), '-B', str(script), 'tick'],
            'EnvironmentVariables': {'HOME': str(HOME), 'PATH': PATH, 'PYTHONUNBUFFERED': '1'},
            'WorkingDirectory': str(script.parent), 'StartInterval': INTERVAL, 'RunAtLoad': True,
            'StandardOutPath': '/dev/null', 'StandardErrorPath': '/dev/null'}


def pause():
    (STATE / 'enabled').unlink(missing_ok=True)


def resume():
    if not loaded():
        raise RuntimeError('Scheduler is not loaded')
    atomic(STATE / 'enabled', b'enabled\n')
    # No forced restart of an active worker. Next tick will process normally.


def install():
    if PLIST.exists() or PLIST.is_symlink() or loaded():
        raise RuntimeError('Existing scheduler; inspect before replacing')
    if launchctl('print', DOMAIN + '/local.ninja.backup', check=False).returncode:
        raise RuntimeError('Expected Ninja backup launchd domain not available')
    for executable in ('docker', 'hermes', 'python3', 'git'):
        if not shutil.which(executable, path=PATH):
            raise RuntimeError('Scheduler executable missing: ' + executable)
    pause()
    started = time.time()
    atomic(PLIST, plistlib.dumps(plist_payload(Path(sys.executable).resolve(), Path(__file__).resolve())))
    try:
        launchctl('bootstrap', DOMAIN, str(PLIST))
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            state = read_state('last-tick.json')
            if loaded() and state.get('at', 0) >= started and state.get('status') == 'paused':
                print('PASS: launchd started a paused tick; no AI request sent')
                return
            time.sleep(0.5)
        raise RuntimeError('Paused scheduler tick not confirmed')
    except BaseException:
        pause()
        if loaded():
            launchctl('bootout', JOB, check=False)
        if not loaded():
            PLIST.unlink(missing_ok=True)
        raise


def uninstall():
    pause()
    # Refuse to interrupt an in-flight request. Pause lets it finish naturally.
    if not PLIST.is_file() or PLIST.is_symlink():
        raise RuntimeError('Expected scheduler plist missing')
    data = plistlib.loads(PLIST.read_bytes())
    args = data.get('ProgramArguments', [])
    if data.get('Label') != LABEL or len(args) != 4 or args[2:] != [str(Path(__file__).resolve()), 'tick']:
        raise RuntimeError('Unexpected scheduler plist; not removed')
    with runner.operation_lock(STATE / 'tick.lock', create=True):
        if loaded():
            launchctl('bootout', JOB)
        if loaded():
            raise RuntimeError('Scheduler still loaded')
        PLIST.unlink()
    print('PASS: scheduler unloaded; no active request interrupted')


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['tick', 'install', 'uninstall', 'pause', 'resume', 'status'])
    args = parser.parse_args()
    ensure_state()
    if args.command == 'tick':
        result = tick()
        print(result)
        return int(result in ('dispatch-error-inspect-queue', 'interrupted-inspect-queue', 'saved-index-needs-retry'))
    if args.command == 'status':
        print(json.dumps({'loaded': loaded(), 'enabled': (STATE / 'enabled').is_file(),
                          **{name: read_state(name + '.json') for name in ('last-tick', 'last-success', 'last-problem')}}, indent=2))
    else:
        globals()[args.command]()
    return 0


if __name__ == '__main__':
    runner.install_signal_handler()
    try:
        sys.exit(main())
    except (Exception, KeyboardInterrupt) as exc:
        # Scheduler launchd logs are discarded; the bounded state is the status surface.
        print('STOP: ' + (str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__), file=sys.stderr)
        sys.exit(1)
