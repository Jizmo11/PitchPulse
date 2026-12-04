import unittest
from strava_matching import preview

F=dict(fixture_id="f",date="2027-04-10",kickoff="2027-04-10T15:00:00+09:30",status="scheduled")
A=dict(activity_id="a",sport_type="Soccer",start_date="2027-04-10T05:15:00Z")

class StravaMatchingTests(unittest.TestCase):
    def check(self,a=A,fixtures=None,**kw):
        return preview([a],[F] if fixtures is None else fixtures,year=2027,**kw)[0]["status"]
    def test_boundaries(self):
        for t in ("14:00:00","16:00:00","14:45:00"):
            self.assertEqual(self.check(dict(A,start_date="2027-04-10T"+t+"+09:30")),"match")
        for t in ("13:59:59","16:00:01"):
            self.assertEqual(self.check(dict(A,start_date="2027-04-10T"+t+"+09:30")),"review")
    def test_utc(self):
        self.assertEqual(self.check(),"match")
    def test_manual_and_historical(self):
        self.assertEqual(self.check(dict(A,manual=True)),"unchanged")
        self.assertEqual(self.check(dict(A,start_date="2026-04-10T05:15:00Z")),"unchanged")
    def test_missing_kickoff(self):
        self.assertEqual(self.check(fixtures=[dict(F,kickoff=None)]),"review")
    def test_cancelled(self):
        self.assertEqual(self.check(fixtures=[dict(F,status="cancelled")]),"review")
    def test_no_fixture(self):
        self.assertEqual(self.check(fixtures=[]),"review")
        self.assertEqual(self.check(fixtures=[],coverage_complete=True),"training")
    def test_duplicates(self):
        result=preview([A,dict(A,activity_id="b")],[F],year=2027)
        self.assertTrue(all(r["status"]=="review" for r in result))
    def test_ambiguous(self):
        self.assertEqual(self.check(fixtures=[F,dict(F,fixture_id="g")]),"review")
    def test_reserved(self):
        result=preview([A,dict(A,activity_id="b",existing_fixture="f")],[F],year=2027)
        self.assertEqual(result[0]["status"],"review")
    def test_other_sport(self):
        self.assertEqual(self.check(dict(A,sport_type="Run")),"unchanged")
    def test_daylight_saving(self):
        f=dict(F,date="2027-01-09",kickoff="2027-01-09T15:00:00+10:30")
        self.assertEqual(self.check(dict(A,start_date="2027-01-09T04:15:00Z"),fixtures=[f]),"match")
