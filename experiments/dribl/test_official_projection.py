import unittest
from official_projection import project

class OfficialProjectionTests(unittest.TestCase):
    def setUp(self):
        self.p=[dict(activity_id=1,fixture_id="f",status="match")]
        self.f=[dict(fixture_id="f",date="2027-04-10",status="completed",home="A",away="B",score=[1,3])]
        self.s=[dict(fixture_id="f",player_id="p",coverage_complete=True,goals=2,yellow_cards=0,assists=3)]
    def run_projection(self,**kw):
        return project(self.p,self.f,self.s,team=kw.get("team","B"),player_id="p",year=2027)
    def test_away_score_and_stats(self):
        row=self.run_projection()[0]
        self.assertEqual((row["goals_for"],row["goals_against"],row["opponent"]),(3,1,"A"))
        self.assertEqual(row["official"],dict(goals=2,yellow_cards=0))
    def test_incomplete(self):
        self.s[0]["coverage_complete"]=False
        self.assertEqual(self.run_projection()[0]["official"],{})
    def test_duplicate_player(self):
        self.s.append(dict(self.s[0]))
        self.assertEqual(self.run_projection()[0]["official"],{})
    def test_unfinished(self):
        self.f[0]["status"]="scheduled"
        self.assertEqual(self.run_projection(),[])
    def test_wrong_team(self):
        self.assertEqual(self.run_projection(team="C"),[])
    def test_duplicate_link(self):
        self.p.append(dict(self.p[0],activity_id=2))
        self.assertEqual(self.run_projection(),[])
    def test_historical(self):
        self.f[0]["date"]="2026-04-10"
        self.assertEqual(self.run_projection(),[])
