import sqlite3
import unittest
from personal import initialise, save
from comparison import seasons

class ComparisonTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
    def put(self,stats,season="2027",competition="c",fixture="f",player="p",source="official"):
        save(self.db,player,competition,season,fixture,source,stats)
    def test_season_order_and_competition(self):
        self.put({"goals":2})
        self.put({"goals":1},season="2026")
        self.put({"goals":3},competition="cup")
        self.assertEqual([(r["season"],r["competition"],r["totals"]["goals"]["total"]) for r in seasons(self.db,"p")],[("2026","c",1),("2027","c",2),("2027","cup",3)])
    def test_matched_coverage(self):
        self.put({"goals":2,"appearance":1,"minutes":90})
        self.put({"appearance":1},fixture="g")
        r=seasons(self.db,"p")[0]
        self.assertEqual(r["goals_per_game"],dict(value=2.0,matched_records=1,recorded_matches=2))
        self.assertEqual(r["goals_per_90"]["value"],2.0)
    def test_zero_and_unknown(self):
        self.put({"goals":0,"appearance":1})
        r=seasons(self.db,"p")[0]
        self.assertEqual(r["goals_per_game"]["value"],0)
        self.assertIsNone(r["assists_per_game"]["value"])
        self.assertIsNone(r["goals_per_90"]["value"])
    def test_manual_priority(self):
        self.put({"goals":1,"appearance":1,"start":1})
        self.put({"goals":2,"assists":1},source="manual")
        r=seasons(self.db,"p")[0]
        self.assertEqual(r["goals_per_game"]["value"],2)
        self.assertEqual(r["assists_per_game"]["value"],1)
        self.assertEqual(r["starting_percentage"]["value"],100)
        self.assertEqual(r["discrepancy_matches"],1)
    def test_player_isolation(self):
        self.put({"goals":9},player="other")
        self.assertEqual(seasons(self.db,"p"),[])
    def test_nonappearance_excluded(self):
        self.put({"goals":0,"appearance":0,"minutes":0})
        self.assertIsNone(seasons(self.db,"p")[0]["goals_per_game"]["value"])
