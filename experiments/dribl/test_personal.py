import sqlite3
import unittest
from personal import initialise, save, matches, summary

class PersonalTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
    def put(self,stats,source="official",season="2027",fixture="f"):
        save(self.db,"p","c",season,fixture,source,stats)
    def test_manual_priority(self):
        self.put({"goals":2},"manual")
        self.put({"goals":1})
        row=matches(self.db,"p","c","2027")[0]
        self.assertEqual(row["effective"]["goals"],2)
        self.assertEqual(row["discrepancies"]["goals"],{"official":1,"manual":2})
    def test_assists_manual_only(self):
        self.put({"assists":3})
        self.assertIsNone(summary(self.db,"p","c","2027")["assists"]["total"])
        self.put({"assists":1},"manual")
        self.assertEqual(summary(self.db,"p","c","2027")["assists"]["total"],1)
    def test_repeat_and_partial(self):
        self.put({"goals":1,"appearance":1})
        self.put({"goals":1})
        self.assertEqual(summary(self.db,"p","c","2027")["goals"]["total"],1)
        self.assertEqual(summary(self.db,"p","c","2027")["appearance"]["total"],1)
    def test_seasons(self):
        self.put({"goals":1},season="2026")
        self.put({"goals":2})
        self.assertEqual(summary(self.db,"p","c","2026")["goals"]["total"],1)
    def test_unknown_vs_zero(self):
        self.put({"goals":0})
        self.put({"appearance":1},fixture="g")
        self.assertEqual(summary(self.db,"p","c","2027")["goals"],dict(total=0,known_matches=1,recorded_matches=2))
    def test_invalid(self):
        with self.assertRaises(ValueError):
            self.put({"goals":-1})
        self.assertEqual(matches(self.db,"p","c","2027"),[])
