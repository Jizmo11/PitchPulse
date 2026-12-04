import sqlite3
import unittest
from retained_sources import initialise, retain

class RetainedSourcesTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
    def test_duplicate_and_scope(self):
        a = retain(self.db,"c","2026","raw","fixture html")
        self.assertEqual(a,retain(self.db,"c","2026","raw","fixture html"))
        retain(self.db,"other","2026","raw","fixture html")
        retain(self.db,"c","2027","raw","fixture html")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM dribl_retained_sources").fetchone()[0],3)
    def test_ladder_history(self):
        a = retain(self.db,"c","2026","ladder",[{"team":"A","points":3}])
        b = retain(self.db,"c","2026","ladder",[{"team":"A","points":6}])
        self.assertNotEqual(a,b)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM dribl_retained_sources").fetchone()[0],2)
    def test_invalid(self):
        for kind,payload in (("raw",""),("ladder",[]),("unknown","x")):
            with self.assertRaises(ValueError):
                retain(self.db,"c","2026",kind,payload)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM dribl_retained_sources").fetchone()[0],0)
