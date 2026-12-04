import sqlite3
import unittest
import json
from storage import initialise as init_fixtures, import_fixtures, list_fixtures
from personal import initialise as init_personal, save, matches
from archive import export_season, restore_empty, rollover_preview

class ArchiveTests(unittest.TestCase):
    def database(self):
        db=sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        init_fixtures(db)
        init_personal(db)
        return db
    def setUp(self):
        self.db=self.database()
        import_fixtures(self.db,"c","2027",[dict(fixture_id="f",home="A",away="B",date="2027-04-01",score=[2,1])])
        save(self.db,"p","c","2027","f","official",{"goals":1})
        save(self.db,"p","c","2027","f","manual",{"goals":2,"assists":1})
    def backup(self):
        return export_season(self.db,"p","c","2027")
    def test_roundtrip(self):
        target=self.database()
        restore_empty(target,self.backup(),"p","c","2027")
        self.assertEqual(export_season(target,"p","c","2027"),self.backup())
    def test_nonempty_rejected(self):
        with self.assertRaises(ValueError):
            restore_empty(self.db,self.backup(),"p","c","2027")
    def test_scope(self):
        save(self.db,"other","c","2027","f","official",{"goals":9})
        self.assertEqual(len(json.loads(self.backup())["personal"]),1)
        with self.assertRaises(ValueError):
            restore_empty(self.database(),self.backup(),"other","c","2027")
    def test_invalid_atomic(self):
        target=self.database()
        data=json.loads(self.backup())
        data["personal"][0]["manual"]["goals"]=-1
        with self.assertRaises(ValueError):
            restore_empty(target,json.dumps(data),"p","c","2027")
        self.assertEqual(list_fixtures(target,"c","2027"),[])
    def test_rollover_preview(self):
        before=self.backup()
        self.assertEqual(rollover_preview(self.db,"p","c","2027","2028")["deleted_records"],0)
        self.assertEqual(self.backup(),before)
