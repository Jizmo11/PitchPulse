import sqlite3
import unittest
from storage import initialise, import_fixtures, list_fixtures

class RetentionTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
        self.item=dict(fixture_id="1",home="A",away="B",date="2026-04-25",score=[1,2])
    def test_discard_extra_fields(self):
        import_fixtures(self.db,"c","2026",[dict(self.item,raw_html="large",other_players=["example"])])
        self.assertEqual(list_fixtures(self.db,"c","2026"),[self.item])
    def test_automatic_reject_old_season(self):
        with self.assertRaises(ValueError):
            import_fixtures(self.db,"c","2026",[self.item],automatic=True,active_season="2027")
        self.assertEqual(list_fixtures(self.db,"c","2026"),[])
    def test_automatic_requires_active_season(self):
        with self.assertRaises(ValueError):
            import_fixtures(self.db,"c","2026",[self.item],automatic=True)
    def test_manual_history_and_active_import(self):
        import_fixtures(self.db,"c","2026",[self.item])
        import_fixtures(self.db,"c","2027",[dict(self.item,date="2027-04-25")],automatic=True,active_season="2027")
        self.assertEqual(list_fixtures(self.db,"c","2026"),[self.item])
        self.assertEqual(len(list_fixtures(self.db,"c","2027")),1)
