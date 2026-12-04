import json
import sqlite3
import unittest
from archive import export_season
from backup_verification import verify_backup
from storage import initialise as init_fixtures, import_fixtures
from personal import initialise as init_personal, save

class BackupVerificationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        init_fixtures(self.db)
        init_personal(self.db)
        import_fixtures(self.db,"c","2026",[dict(fixture_id="f",home="A",away="B",date="2026-04-01")])
        save(self.db,"p","c","2026","f","official",{"goals":1})
        save(self.db,"p","c","2026","f","manual",{"goals":2,"assists":1})
        self.archive = export_season(self.db,"p","c","2026")
    def verify(self, archive):
        before = list(self.db.iterdump())
        try:
            return verify_backup(self.db,archive,"p","c","2026")
        finally:
            self.assertEqual(before,list(self.db.iterdump()))
    def test_roundtrip(self):
        result = self.verify(self.archive)
        self.assertTrue(result["backup_verified"])
        self.assertFalse(result["cleanup_enabled"])
        self.assertEqual(result["deleted_records"],0)
        self.assertEqual(result["personal_matches"],1)
        self.assertEqual(len(result["sha256"]),64)
    def test_tampered(self):
        data = json.loads(self.archive)
        data["fixtures"] = []
        with self.assertRaises(ValueError):
            self.verify(json.dumps(data))
    def test_stale(self):
        save(self.db,"p","c","2026","f","manual",{"assists":3})
        with self.assertRaises(ValueError):
            self.verify(self.archive)
    def test_wrong_scope(self):
        data = json.loads(self.archive)
        data["player"] = "other"
        with self.assertRaises(ValueError):
            self.verify(json.dumps(data))
    def test_invalid_json(self):
        with self.assertRaises(ValueError):
            self.verify("not json")
