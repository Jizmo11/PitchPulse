import sqlite3
import unittest
from storage import initialise, import_fixtures, list_fixtures
from data_adapter import activity_preview

class FixtureStatusTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
        self.f=dict(fixture_id="f",home="A",away="B",date="2027-04-10")
    def put(self,**kw):
        return import_fixtures(self.db,"c","s",[dict(self.f,**kw)])
    def get(self):
        return list_fixtures(self.db,"c","s")[0]
    def preview(self,statuses=None):
        return activity_preview(self.db,[dict(id=123,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")],competition="c",season="s",team="A",year=2027,fixture_statuses=statuses or {},manual_ids=set(),existing_links={})[0]["status"]
    def test_persist(self):
        self.put(status="scheduled",kickoff="15:00")
        self.assertEqual(self.preview(),"match")
        self.put()
        self.assertEqual(self.get()["status"],"scheduled")
    def test_cancel(self):
        self.put(status="scheduled",kickoff="15:00")
        self.put(status="cancelled")
        self.assertNotIn("kickoff",self.get())
        self.assertEqual(self.preview({"f":"scheduled"}),"review")
    def test_reschedule(self):
        self.put(status="completed",kickoff="15:00",score=[1,0])
        self.put(date="2027-04-17",status="rescheduled")
        self.assertNotIn("kickoff",self.get())
        self.assertNotIn("score",self.get())
        self.assertEqual(self.get()["status"],"rescheduled")
        self.assertEqual(self.get()["fixture_id"],"f")
    def test_changed_date_without_status(self):
        self.put(status="scheduled",kickoff="15:00")
        self.put(date="2027-04-17")
        self.assertEqual(self.get()["status"],"unknown")
    def test_invalid(self):
        with self.assertRaises(ValueError):
            self.put(status="maybe")
        self.assertEqual(list_fixtures(self.db,"c","s"),[])
    def test_unknown(self):
        self.put(status="unknown",kickoff="15:00")
        self.assertEqual(self.preview(),"review")
