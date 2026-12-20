import unittest
from unittest.mock import patch
from pathlib import Path
import sys
import compatibility

class CompatibilityTest(unittest.TestCase):
    def setUp(self): compatibility._APPROVED.clear()
    def test_cache_is_kind_and_revision_specific(self):
        with patch('compatibility.subprocess.run') as run:
            run.return_value.returncode=0
            run.return_value.stdout='SWIPE_COMPAT_OK\n'
            for revision,kind in [('a','vision'),('a','vision'),('a','research'),('b','vision')]:
                compatibility.validate(Path('/tmp'),sys.executable,revision,kind)
            self.assertEqual(run.call_count,3)
    def test_failure_never_approved(self):
        with patch('compatibility.subprocess.run') as run:
            run.return_value.returncode=1
            run.return_value.stdout='SWIPE_COMPAT_OK\n'
            for _ in range(2):
                with self.assertRaises(RuntimeError): compatibility.validate(Path('/tmp'),sys.executable,'a','vision')
            self.assertEqual(run.call_count,2)
