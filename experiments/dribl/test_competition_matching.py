import unittest
from competition_matching import competition_preview

class CompetitionTests(unittest.TestCase):
    def setUp(self):
        self.f=dict(fixture_id="league-a",home="A",away="B",date="2027-04-10",kickoff="15:00",status="completed")
        self.a=dict(activity_id=1,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")
    def run_preview(self,cup,activities=None):
        return competition_preview([dict(competition="league",team="A",fixtures=[self.f]),dict(competition="cup",team="A",fixtures=[cup])], [self.a] if activities is None else activities,year=2027)
    def test_league_and_cup(self):
        cup=dict(self.f,fixture_id="cup-a",date="2027-04-17")
        result=self.run_preview(cup,[self.a,dict(self.a,activity_id=2,start_date="2027-04-17T05:15:00Z")])
        self.assertEqual([p["competition"] for p in result],["league","cup"])
    def test_cross_competition_ambiguity(self):
        result=self.run_preview(dict(self.f,fixture_id="cup-a"))
        self.assertEqual(result[0]["status"],"review")
        self.assertIsNone(result[0]["competition"])
    def test_duplicate_identity(self):
        with self.assertRaises(ValueError):
            self.run_preview(self.f)
    def test_manual(self):
        self.assertEqual(self.run_preview(dict(self.f,fixture_id="cup-a"),[dict(self.a,manual=True)])[0]["status"],"unchanged")
    def test_reserved(self):
        result=self.run_preview(dict(self.f,fixture_id="cup-a",date="2027-04-17"),[self.a,dict(activity_id=2,existing_fixture="league-a")])
        self.assertEqual(result[0]["status"],"review")
    def test_historical(self):
        self.assertEqual(self.run_preview(dict(self.f,fixture_id="cup-a"),[dict(self.a,start_date="2026-04-10T05:15:00Z")])[0]["status"],"unchanged")
