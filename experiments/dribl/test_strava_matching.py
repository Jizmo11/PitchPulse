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
        self.assertEqual(self.check(fixtures=[],coverage_complete=True),"review")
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

    def test_title_hints(self):
        for name, hint in [("Cup Round 2 vs St Paul", "possible_match"), ("4 - 0 W vs Hawks", "possible_match"), ("We are back", "possible_match"), ("Training vs Hawks", "review"), ("Training", "possible_training")]:
            result = preview([dict(A,name=name)],[],year=2027)[0]
            self.assertEqual(result["suggestion"],hint)
            self.assertEqual(result["status"],"review")
            self.assertIsNone(result["fixture_id"])
        self.assertEqual(self.check(dict(A,name="Training")),"match")
        self.assertEqual(self.check(dict(A,name="Cup",manual=True)),"unchanged")
    def test_weekday_hint(self):
        a=dict(A,start_date="2027-04-07T09:00:00Z",name="Evening Football (Soccer)")
        result=preview([a],[],year=2027)[0]
        self.assertEqual(result["suggestion"],"possible_training")
        self.assertEqual(result["status"],"review")
