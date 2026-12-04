import sqlite3
import unittest
from storage import initialise as init_fixtures, import_fixtures
from personal import initialise as init_personal, save
from active_season import initialise, switch_season
from retention_preview import preview

class RetentionPreviewTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        init_fixtures(self.db)
        init_personal(self.db)
        initialise(self.db)
        import_fixtures(self.db,"c","2026",[dict(fixture_id="f",home="A",away="B",date="2026-04-01")])
        save(self.db,"p","c","2026","f","manual",{"goals":2})
        save(self.db,"p","c","2026","f","official",{"goals":1})
        save(self.db,"other","other","2025","f","manual",{"goals":9})

    def test_preview_read_only(self):
        switch_season(self.db,"c","2027",expected_previous=None)
        before=list(self.db.iterdump())
        result=preview(self.db,"c")
        self.assertEqual(before,list(self.db.iterdump()))
        self.assertEqual(result["seasons"][0]["retained_personal_matches"],1)
        self.assertEqual(result["seasons"][0]["status"],"historical")
        self.assertEqual(result["seasons"][1]["status"],"active")
        self.assertFalse(result["cleanup_enabled"])
        self.assertFalse(result["backup_verified"])
        self.assertEqual(result["deleted_records"],0)

    def test_no_active_selection(self):
        result=preview(self.db,"c")
        self.assertEqual(result["seasons"][0]["status"],"unclassified")
        self.assertEqual(len(result["seasons"]),1)
        self.assertEqual(result["seasons"][0]["deletion_candidates"],0)
