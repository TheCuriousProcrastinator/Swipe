import contextlib
import datetime as dt
import io
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import runner
import scheduler


def inventory(eligible=1, running=0, owners=1, enabled=True, manual=0):
    return {'activeOwners': owners, 'activeEligible': eligible, 'activeRunning': running, 'automaticEnabled': enabled, 'manualEligible': manual}


class RunnerTests(unittest.TestCase):
    def setUp(self):
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        self.safe = self.stack.enter_context(patch.object(runner, 'check_safe'))
        self.managed = self.stack.enter_context(patch.object(runner, 'managed_python', return_value='/mock/python'))
        self.quota = self.stack.enter_context(patch.object(runner, 'quota'))
        self.cli = self.stack.enter_context(patch.object(runner, 'cli'))
        self.cli.side_effect = self.idle_cli
        self.finish = self.stack.enter_context(patch.object(runner, 'finish'))
        self.run = self.stack.enter_context(patch.object(runner.subprocess, 'run'))
        self.out = self.stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
        self.stack.enter_context(contextlib.redirect_stderr(io.StringIO()))

    def idle_cli(self, command, *args, **kwargs):
        if command == 'source-pending':
            return False
        if command == 'inventory':
            return self.cli.return_value
        raise AssertionError('Unexpected CLI command: ' + command)

    def test_idle_no_quota_no_dispatch(self):
        self.cli.return_value = inventory(eligible=0)
        self.assertFalse(runner.analyze(automatic=True))
        self.assertEqual([c.args for c in self.cli.call_args_list], [('source-pending',), ('inventory',)])
        self.managed.assert_not_called()
        self.quota.assert_not_called()
        self.run.assert_not_called()

    def test_source_dispatch_precedes_image_analysis(self):
        with patch('source_research.dispatch', return_value=True) as dispatch:
            self.assertEqual(runner.analyze(automatic=True), 'source-researched')
        dispatch.assert_called_once_with()
        self.safe.assert_called_once_with()
        self.cli.assert_not_called()
        self.quota.assert_not_called()
        self.run.assert_not_called()

    def test_web_pause_before_quota_or_claim(self):
        self.cli.return_value = inventory(enabled=False)
        with self.assertRaisesRegex(runner.Deferred, 'web-paused'):
            runner.analyze(automatic=True)
        self.quota.assert_not_called()
        self.run.assert_not_called()

    def test_explicit_request_while_automatic_off(self):
        self.prepare_job()
        original=self.cli.side_effect
        self.cli.side_effect=lambda command,*a,**k: inventory(enabled=False,manual=1) if command=='inventory' else original(command,*a,**k)
        self.assertTrue(runner.analyze(automatic=True))
        self.assertIn(('claim','automatic'),[c.args for c in self.cli.call_args_list])
        self.assertEqual(self.finish.call_args.args[1],'success')

    def test_web_pause_after_claim_returns_pending(self):
        self.prepare_job()
        normal = self.cli.side_effect
        self.cli.side_effect = lambda command, *a, **k: False if command == 'automatic-allowed' else normal(command,*a,**k)
        with self.assertRaisesRegex(runner.Deferred, 'web-paused'):
            runner.analyze(automatic=True)
        self.finish.assert_called_once()
        self.assertEqual(self.finish.call_args.args[1:], ('pending', None))
        self.run.assert_not_called()

    def test_owner_and_running_guards(self):
        for inv, code in [(inventory(owners=2), 'multiple-owners'),
                          (inventory(running=1), 'running-job-needs-inspection')]:
            self.cli.return_value = inv
            with self.assertRaisesRegex(runner.Deferred, code):
                runner.analyze(automatic=True)
        self.quota.assert_not_called()
        self.run.assert_not_called()

    def test_unavailable_or_recovery_no_dispatch(self):
        for code in ('container-unavailable', 'backup-recovery', 'ssd-unavailable'):
            self.safe.side_effect = runner.Deferred(code)
            with self.assertRaisesRegex(runner.Deferred, code):
                runner.analyze(automatic=True)
        self.cli.assert_not_called()
        self.quota.assert_not_called()
        self.run.assert_not_called()

    def test_low_or_unknown_quota_before_claim(self):
        self.cli.return_value = inventory()
        for code in ('quota-low', 'quota-unknown'):
            self.quota.side_effect = runner.Deferred(code)
            with self.assertRaisesRegex(runner.Deferred, code):
                runner.analyze(automatic=True)
        self.assertEqual([c.args for c in self.cli.call_args_list], [('source-pending',), ('inventory',)] * 2)
        self.run.assert_not_called()

    def prepare_job(self, index=True):
        self.job = {'bookmarkId': 'mock-id', 'requestId': 'request', 'image': 'aW1hZ2U='}
        self.cli.side_effect = lambda command, *args, **kwargs: {
            'source-pending': False, 'inventory': inventory(), 'claim': self.job, 'reindex': index, 'automatic-allowed': True}[command]
        def vision(args, **kwargs):
            result = {'answer': json.dumps({'description': 'PRIVATE TEXT', 'keywords': ['poster'],
                                            'creative_insight': '', 'visible_text': 'PRIVATE TEXT'})}
            Path(args[8]).write_text(json.dumps(result))
            return Mock(returncode=0)
        self.run.side_effect = vision

    def test_pending_success_private_and_no_duplicate_on_next_idle_tick(self):
        self.prepare_job()
        self.assertTrue(runner.analyze(automatic=True))
        self.assertEqual(self.finish.call_args.args[1], 'success')
        self.assertEqual(self.quota.call_count, 2)
        self.assertEqual(self.run.call_count, 1)
        self.assertIn(('reindex', 'mock-id'), [c.args for c in self.cli.call_args_list])
        self.assertNotIn('PRIVATE TEXT', self.out.getvalue())
        self.cli.side_effect = self.idle_cli
        self.cli.return_value = inventory(eligible=0)
        self.assertFalse(runner.analyze(automatic=True))
        self.assertEqual(self.run.call_count, 1)

    def test_quota_after_claim_restores_pending(self):
        self.prepare_job()
        self.quota.side_effect = [None, runner.Deferred('quota-low')]
        with self.assertRaises(runner.Deferred):
            runner.analyze(automatic=True)
        self.assertEqual(self.finish.call_args.args[1:], ('pending', None))
        self.run.assert_not_called()

    def test_interruption_after_launch_is_uncertain(self):
        self.prepare_job()
        self.run.side_effect = KeyboardInterrupt()
        with self.assertRaises(KeyboardInterrupt):
            runner.analyze(automatic=True)
        self.assertEqual(self.finish.call_args.args[1], 'uncertain')
        self.assertFalse(any(c.args[0] == 'reindex' for c in self.cli.call_args_list))

    def test_index_failure_never_requeues_success(self):
        self.prepare_job(index=False)
        with self.assertRaises(runner.IndexNeedsRetry):
            runner.analyze(automatic=True)
        self.finish.assert_called_once()
        self.assertEqual(self.finish.call_args.args[1], 'success')


class GuardTests(unittest.TestCase):
    def test_real_exclusive_lock_and_release(self):
        with tempfile.TemporaryDirectory() as d:
            lock = Path(d) / 'run.lock'
            with runner.operation_lock(lock, create=True):
                with self.assertRaises(runner.Busy):
                    with runner.operation_lock(lock):
                        self.fail('duplicate lock')
            with runner.operation_lock(lock):
                self.assertTrue(lock.exists())

    def test_missing_backup_lock_not_created(self):
        with tempfile.TemporaryDirectory() as d:
            lock = Path(d) / 'run.lock'
            with self.assertRaises(FileNotFoundError):
                with runner.operation_lock(lock):
                    pass
            self.assertFalse(lock.exists())

    def test_quota_fail_closed(self):
        for response, code in [('unparseable', 'quota-unknown'),
                               ('Weekly: 5% remaining\nSession: 99% remaining', 'quota-low')]:
            with patch.object(runner, 'run', return_value=response), patch.object(runner, 'cli', return_value={'weeklyReserve':5,'sessionReserve':10}):
                with self.assertRaisesRegex(runner.Deferred, code):
                    runner.quota()

    def test_safety_real_recovery_and_container_guard(self):
        import plistlib
        mount = plistlib.dumps({'VolumeUUID': 'F89D5319-BB31-4778-86FC-52E0F25946D1',
                                'MountPoint': '/Volumes/Alex SSD'}).decode()
        with tempfile.TemporaryDirectory() as d:
            home = Path(d)
            journal = home / '.ninja-backup/state/restart-journal.json'
            journal.parent.mkdir(parents=True)
            journal.write_text('{"recovery":true}')
            with patch.object(runner.Path, 'home', return_value=home), \
                 patch.object(runner, 'run', return_value=mount), \
                 patch.object(runner, 'check_container') as container:
                with self.assertRaisesRegex(runner.Deferred, 'backup-recovery'):
                    runner.check_safe()
                container.side_effect = RuntimeError('unhealthy')
                with self.assertRaisesRegex(runner.Deferred, 'container-unavailable'):
                    runner.check_safe()


class SchedulerTests(unittest.TestCase):
    def setUp(self):
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        self.temp = self.stack.enter_context(tempfile.TemporaryDirectory())
        self.state = Path(self.temp)
        os.chmod(self.state, 0o700)
        self.stack.enter_context(patch.object(scheduler, 'STATE', self.state))
        self.window = self.stack.enter_context(patch.object(scheduler, 'backup_window', return_value=False))
        self.runnerlock = self.stack.enter_context(patch.object(runner, 'runner_lock', side_effect=contextlib.nullcontext))
        self.backuplock = self.stack.enter_context(patch.object(runner, 'backup_lock', side_effect=contextlib.nullcontext))
        self.analyze = self.stack.enter_context(patch.object(runner, 'analyze', return_value=False))

    def enable(self):
        (self.state / 'enabled').touch()

    def test_default_disabled_and_resume_pause(self):
        self.assertEqual(scheduler.tick(), 'paused')
        self.analyze.assert_not_called()
        with patch.object(scheduler, 'loaded', return_value=True):
            scheduler.resume()
        self.assertEqual(scheduler.tick(), 'idle')
        scheduler.pause()
        self.assertEqual(scheduler.tick(), 'paused')
        self.analyze.assert_called_once_with(automatic=True)

    def test_shared_backup_lock_blocks_work(self):
        self.enable()
        self.backuplock.side_effect = runner.Busy('lock held')
        self.assertEqual(scheduler.tick(), 'busy')
        self.analyze.assert_not_called()

    def test_existing_manual_lock_blocks_work(self):
        self.enable()
        self.runnerlock.side_effect = runner.Busy('lock held')
        self.assertEqual(scheduler.tick(), 'busy')
        self.backuplock.assert_not_called()
        self.analyze.assert_not_called()

    def test_second_tick_does_not_overwrite_state(self):
        self.enable()
        with runner.operation_lock(self.state / 'tick.lock', create=True):
            self.assertEqual(scheduler.tick(), 'busy')
        self.assertFalse((self.state / 'last-tick.json').exists())
        self.analyze.assert_not_called()

    def test_backup_window(self):
        self.enable()
        self.window.return_value = True
        self.assertEqual(scheduler.tick(), 'backup-window')
        self.analyze.assert_not_called()
        with patch.object(scheduler, 'backup_window', ORIGINAL_WINDOW):
            for h, m, expected in [(0, 0, False), (0, 1, True), (3, 59, True), (4, 0, False), (23, 59, False)]:
                self.assertEqual(scheduler.backup_window(dt.datetime(2026, 12, 13, h, m)), expected)

    def test_quota_cooldown_not_extended(self):
        self.enable()
        self.analyze.side_effect = runner.Deferred('quota-low')
        self.assertEqual(scheduler.tick(), 'quota-low')
        state = scheduler.read_state('last-tick.json')
        self.assertEqual(scheduler.tick(), 'quota-low')
        self.assertEqual(scheduler.read_state('last-tick.json'), state)
        self.analyze.assert_called_once()

    def test_privacy_and_bounded_state(self):
        self.enable()
        self.analyze.side_effect = RuntimeError('PRIVATE SECRET')
        self.assertEqual(scheduler.tick(), 'dispatch-error-inspect-queue')
        self.assertNotIn('PRIVATE SECRET', (self.state / 'last-problem.json').read_text())
        self.assertEqual((self.state / 'last-tick.json').stat().st_mode & 0o777, 0o600)
        self.assertEqual(sorted(p.name for p in self.state.glob('*.json')), ['last-problem.json', 'last-tick.json'])

    def test_single_dispatch_and_index_separation(self):
        self.enable()
        self.analyze.side_effect = runner.IndexNeedsRetry('saved')
        self.assertEqual(scheduler.tick(), 'saved-index-needs-retry')
        self.analyze.assert_called_once_with(automatic=True)
        self.analyze.side_effect = None
        self.analyze.return_value = True
        self.assertEqual(scheduler.tick(), 'analyzed')
        self.assertEqual(scheduler.read_state('last-success.json')['status'], 'analyzed')
        self.assertEqual(scheduler.read_state('last-problem.json')['status'], 'saved-index-needs-retry')

    def test_source_dispatch_status_is_distinct(self):
        self.enable()
        self.analyze.return_value = 'source-researched'
        self.assertEqual(scheduler.tick(), 'source-researched')
        self.assertEqual(scheduler.read_state('last-tick.json')['status'], 'source-researched')
        self.assertFalse((self.state / 'last-success.json').exists())
        self.analyze.assert_called_once_with(automatic=True)

    def test_plist_periodic_not_keepalive(self):
        p = scheduler.plist_payload(Path('/usr/bin/python3'), Path('/repo/scheduler.py'))
        self.assertEqual(p['StartInterval'], 60)
        self.assertNotIn('KeepAlive', p)
        self.assertTrue(p['RunAtLoad'])
        self.assertEqual(p['ProgramArguments'], ['/usr/bin/python3', '-B', '/repo/scheduler.py', 'tick'])
        self.assertEqual(p['StandardOutPath'], '/dev/null')
        self.assertEqual(p['StandardErrorPath'], '/dev/null')


ORIGINAL_WINDOW = scheduler.backup_window
if __name__ == '__main__':
    unittest.main()
