import unittest
from copy import deepcopy
from integration_preview import integration_preview

class IntegrationTests(unittest.TestCase):
    def setUp(self):
        self.f=dict(fixture_id="fixture-a",home="A",away="B",date="2027-04-10",kickoff="15:00",status="completed",score=[3,1])
        self.a=dict(activity_id=1,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")
        self.s=dict(fixture_id="fixture-a",player_id="player-a",coverage_complete=True,goals=1,yellow_cards=0)
    def run_preview(self,current=None,incoming=None,activities=None,manual=None):
        return integration_preview(current or [],[self.f] if incoming is None else incoming,[self.a] if activities is None else activities,[self.s],manual or {},team="A",player_id="player-a",year=2027)
    def test_full_pipeline(self):
        before=deepcopy((self.f,self.a,self.s))
        result=self.run_preview(manual={1:dict(goals=2,assists=1)})
        self.assertTrue(result["read_only"])
        self.assertFalse(result["coverage_complete"])
        self.assertEqual(result["proposals"][0]["fixture_id"],"fixture-a")
        self.assertEqual(result["official"][0]["goals_for"],3)
        self.assertEqual(result["reconciliation"][0]["effective"],dict(goals=2,assists=1,yellow_cards=0))
        self.assertEqual(result["reconciliation"][0]["status"],"review")
        self.assertEqual((self.f,self.a,self.s),before)
    def test_duplicate_activities(self):
        result=self.run_preview(activities=[self.a,dict(self.a,activity_id=2)])
        self.assertEqual(result["official"],[])
    def test_manual_classification(self):
        self.assertEqual(self.run_preview(activities=[dict(self.a,manual=True)])["official"],[])
    def test_missing_fixture(self):
        result=self.run_preview(current=[self.f],incoming=[dict(self.f,fixture_id="fixture-b",date="2027-04-17")])
        self.assertEqual(result["official"],[])
    def test_identity_conflict(self):
        result=self.run_preview(current=[self.f],incoming=[dict(self.f,away="C")])
        self.assertEqual(result["official"],[])
    def test_historical_activity(self):
        result=self.run_preview(activities=[dict(self.a,start_date="2026-04-10T05:15:00Z")])
        self.assertEqual(result["proposals"][0]["status"],"unchanged")
