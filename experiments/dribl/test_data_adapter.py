import sqlite3
import unittest
from storage import initialise, import_fixtures
from data_adapter import activity_preview, member_preview

class AdapterTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
        import_fixtures(self.db,"c","s",[dict(fixture_id="f",home="A",away="B",date="2027-04-10",kickoff="15:00",round="1"),dict(fixture_id="g",home="C",away="D",date="2027-04-10",kickoff="15:00",round="1")])
    def run_preview(self,statuses=None,links=None,manual=None):
        return activity_preview(self.db,[dict(id=123,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")],competition="c",season="s",team="A",year=2027,fixture_statuses=statuses or {},manual_ids=manual or set(),existing_links=links or {})[0]
    def test_team_scope_and_time(self):
        self.assertEqual(self.run_preview({"f":"completed","g":"completed"})["fixture_id"],"f")
    def test_missing_status_does_not_block_match(self):
        self.assertEqual(self.run_preview()["status"],"match")
    def test_explicit_unknown_status(self):
        self.assertEqual(self.run_preview({"f":"unknown"})["status"],"review")
    def test_scoreless_fixture_with_existing_link(self):
        self.assertEqual(self.run_preview(links={456:"f"})["status"],"review")
    def test_scoreless_fixture_with_manual_override(self):
        self.assertEqual(self.run_preview(manual={123})["status"],"unchanged")
    def test_external_link(self):
        self.assertEqual(self.run_preview({"f":"completed"},{456:"f"})["status"],"review")
    def test_manual(self):
        self.assertEqual(self.run_preview({"f":"completed"},manual={123})["status"],"unchanged")
    def test_member(self):
        rows=[dict(home="A",away="B",date_label="Sat 10 Apr",round="R1")]
        self.assertEqual(member_preview(self.db,rows,competition="c",season="s",team="A",year=2027)[0]["fixture_id"],"f")
