import unittest
from fixture_refresh import refresh_plan

class RefreshTests(unittest.TestCase):
    def setUp(self):
        self.f=dict(fixture_id="f",home="A",away="B",date="2027-04-10",status="scheduled")
    def plan(self,old,new):
        return refresh_plan(old,new,team="A",year=2027)
    def test_repeat(self):
        self.assertEqual(self.plan([self.f],[self.f])[0]["action"],"unchanged")
    def test_score_update(self):
        self.assertEqual(self.plan([self.f],[dict(self.f,score=[1,0],status="completed")])[0]["action"],"update")
    def test_missing_retained(self):
        rows=self.plan([self.f],[dict(self.f,fixture_id="g",date="2027-04-17")])
        self.assertEqual([r["action"] for r in rows],["retain_missing","insert"])
    def test_collision(self):
        self.assertEqual(self.plan([self.f],[dict(self.f,fixture_id="g")])[1]["action"],"review")
    def test_changed_teams(self):
        self.assertEqual(self.plan([self.f],[dict(self.f,away="C")])[0]["action"],"review")
    def test_invalid(self):
        for rows in ([],[self.f,self.f],[dict(self.f,date="2026-04-10")],[dict(self.f,home="C")]):
            with self.assertRaises(ValueError):
                self.plan([],rows)
