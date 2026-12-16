import unittest,json
from runner import allowed,quota_values,parse_answer,drain
from unittest.mock import Mock
class Test(unittest.TestCase):
    def test_budget(self):
        self.assertTrue(allowed('Weekly: 99% remaining\nSession: 98% remaining'))
        self.assertTrue(allowed('Weekly: 6% remaining\nSession: 11% remaining'))
        self.assertFalse(allowed('Weekly: 5% remaining\nSession: 98% remaining'))
        self.assertFalse(allowed('Weekly: 99% remaining\nSession: 10% remaining'))
        self.assertFalse(allowed('Weekly: 6% remaining\nSession: 11% remaining', 6, 10))
        self.assertTrue(allowed('Weekly: 1% remaining\nSession: 1% remaining', 0, 0))
        self.assertFalse(allowed('Weekly: 0% remaining\nSession: 1% remaining', 0, 0))
    def test_observed_settings_are_read_for_every_check(self):
        from unittest.mock import patch
        import runner
        usage='Weekly: 6% remaining\nSession: 11% remaining'
        with patch.object(runner,'run',return_value=usage), patch.object(runner,'cli',side_effect=[{'weeklyReserve':5,'sessionReserve':10},{'weeklyReserve':10,'sessionReserve':10}]) as cli:
            runner.quota()
            with self.assertRaisesRegex(runner.Deferred,'quota-low'): runner.quota()
            self.assertEqual(cli.call_count,2)
            self.assertEqual(json.loads(cli.call_args.kwargs['data']),{'weeklyRemaining':6.0,'sessionRemaining':11.0})
    def test_invalid_or_missing_settings_fail_closed(self):
        from unittest.mock import patch
        import runner
        for limits in (None, {}, {'weeklyReserve':-1,'sessionReserve':10}, {'weeklyReserve':True,'sessionReserve':10}):
            with patch.object(runner,'run',return_value='Weekly: 99% remaining\nSession: 99% remaining'), patch.object(runner,'cli',return_value=limits):
                with self.assertRaisesRegex(runner.Deferred,'quota-unknown'): runner.quota()
    def test_unknown_usage_records_unknown_and_defers(self):
        from unittest.mock import patch
        import runner
        with patch.object(runner,'run',return_value='unknown'), patch.object(runner,'cli') as cli:
            with self.assertRaisesRegex(runner.Deferred,'quota-unknown'): runner.quota()
            cli.assert_called_once_with('quota-observe',data='null')
    def test_unknown(self):
        for x in ['', 'Weekly: 101% remaining\nSession: 99% remaining','Weekly: 99% remaining']:
            with self.assertRaises(RuntimeError):quota_values(x)
    def test_result(self):
        a={'description':'Poster','keywords':[' Dark Humor ','dark  humor'],'creative_insight':'','visible_text':'','tags':['no']}
        self.assertEqual(parse_answer(json.dumps(a))['keywords'],['dark humor'])
        self.assertNotIn('tags',parse_answer(json.dumps(a)))
    def test_invalid(self):
        with self.assertRaises(KeyError):parse_answer('{}')
    def test_drain_stops_when_empty(self):
        analyze=Mock(side_effect=[True,False,True]); self.assertEqual(drain(3,analyze),1); self.assertEqual(analyze.call_count,2)
    def test_drain_respects_snapshot_limit(self):
        analyze=Mock(return_value=True); self.assertEqual(drain(2,analyze),2); self.assertEqual(analyze.call_count,2)
    def test_drain_stops_on_quota_or_dispatch_error(self):
        analyze=Mock(side_effect=[True,RuntimeError('guard'),True])
        with self.assertRaises(RuntimeError):drain(3,analyze)
        self.assertEqual(analyze.call_count,2)
if __name__=='__main__':unittest.main()
