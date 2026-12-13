import unittest,json
from runner import allowed,quota_values,parse_answer,drain
from unittest.mock import Mock
class Test(unittest.TestCase):
    def test_budget(self):
        self.assertTrue(allowed('Weekly: 99% remaining\nSession: 98% remaining'))
        self.assertFalse(allowed('Weekly: 91% remaining\nSession: 98% remaining'))
        self.assertFalse(allowed('Weekly: 99% remaining\nSession: 15% remaining'))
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
