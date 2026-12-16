import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch
import source_research as s

class TestResearch(unittest.TestCase):
    def test_idle_never_dispatches(self):
        with patch.object(s.runner,'cli',return_value=False) as cli, patch.object(s.runner,'quota') as quota:
            self.assertFalse(s.dispatch());cli.assert_called_once_with('source-pending');quota.assert_not_called()
    def test_success_query_only_and_no_fallback(self):
        payload={'status':'no_candidates','attribution':'unverified','candidates':[],'research_summary':'none'}
        with patch.object(s.runner,'cli',side_effect=[True,{'requestId':'id','query':'Public text'},True,True]) as cli, patch.object(s.runner,'check_safe'),patch.object(s.runner,'managed_python',return_value='python'),patch.object(s.runner,'run',return_value=''),patch.object(s.runner,'quota'),patch.object(s.subprocess,'run',return_value=SimpleNamespace(returncode=0,stdout=s.MARKER+json.dumps(payload))) as child:
            self.assertTrue(s.dispatch());self.assertEqual(json.loads(child.call_args.kwargs['input']),'Public text');self.assertEqual(child.call_count,1);cli.assert_called_with('source-finish','id','success',data=json.dumps(payload))
    def test_uncertain_never_retries(self):
        with patch.object(s.runner,'cli',side_effect=[True,{'requestId':'id','query':'Public text'},True,True]) as cli, patch.object(s.runner,'check_safe'),patch.object(s.runner,'managed_python',return_value='python'),patch.object(s.runner,'run',return_value=''),patch.object(s.runner,'quota'),patch.object(s.subprocess,'run',return_value=SimpleNamespace(returncode=1,stdout='')) as child:
            with self.assertRaises(RuntimeError):s.dispatch()
            self.assertEqual(child.call_count,1);cli.assert_called_with('source-finish','id','uncertain',data='null')
    def test_quota_defers_before_claim(self):
        with patch.object(s.runner,'cli',return_value=True) as cli,patch.object(s.runner,'check_safe'),patch.object(s.runner,'managed_python',return_value='python'),patch.object(s.runner,'run',return_value=''),patch.object(s.runner,'quota',side_effect=s.runner.Deferred('quota-low')),patch.object(s.subprocess,'run') as child:
            with self.assertRaises(s.runner.Deferred):s.dispatch()
            cli.assert_called_once_with('source-pending');child.assert_not_called()
