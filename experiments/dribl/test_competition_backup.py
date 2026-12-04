from retained_sources import initialise as init_retained, retain
import json
import sqlite3
import unittest
from competition_backup import snapshot, verify_competition
from storage import initialise as init_fixtures, import_fixtures
from personal import initialise as init_personal, save
from active_season import initialise as init_active, switch_season

class CompetitionBackupTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        init_fixtures(self.db)
        init_personal(self.db)
        init_active(self.db)
        init_retained(self.db)
        for competition, season in (("c","2026"),("c","2027"),("other","2026")):
            import_fixtures(self.db,competition,season,[dict(fixture_id="f",home="A",away="B",date=season+"-04-01")])
            for player in ("p","q"):
                save(self.db,player,competition,season,"f","official",{"goals":1})
                save(self.db,player,competition,season,"f","manual",{"goals":2,"assists":1})
        switch_season(self.db,"c","2027",expected_previous=None)
        retain(self.db,"c","2026","raw","fixture html")
        retain(self.db,"c","2027","ladder",[{"team":"A","points":3}])
        retain(self.db,"other","2026","raw","other html")
        self.archive = snapshot(self.db,"c")
    def test_roundtrip_and_scope(self):
        before = list(self.db.iterdump())
        result = verify_competition(self.db,self.archive,"c")
        self.assertTrue(result["backup_verified"])
        self.assertEqual(result["counts"],dict(dribl_fixtures=2,dribl_personal=8,dribl_active_season=1,dribl_retained_sources=2))
        self.assertFalse(result["cleanup_enabled"])
        self.assertEqual(result["deleted_records"],0)
        self.assertEqual(before,list(self.db.iterdump()))
    def test_missing_player_record(self):
        data = json.loads(self.archive)
        data["rows"]["dribl_personal"].pop()
        with self.assertRaises(ValueError):
            verify_competition(self.db,json.dumps(data),"c")
    def test_stale(self):
        save(self.db,"q","c","2026","f","manual",{"assists":4})
        with self.assertRaises(ValueError):
            verify_competition(self.db,self.archive,"c")
    def test_wrong_competition(self):
        with self.assertRaises(ValueError):
            verify_competition(self.db,self.archive,"other")
    def test_caller_transaction_preserved(self):
        self.db.execute("BEGIN")
        self.db.execute("UPDATE dribl_active_season SET season=? WHERE competition=?",("2026","c"))
        snapshot(self.db,"c")
        self.assertTrue(self.db.in_transaction)
        self.db.rollback()
        self.assertEqual(snapshot(self.db,"c"),self.archive)

    def test_missing_retained_source(self):
        data = json.loads(self.archive)
        data["rows"]["dribl_retained_sources"].pop()
        with self.assertRaises(ValueError):
            verify_competition(self.db,json.dumps(data),"c")
    def test_new_ladder_invalidates_backup(self):
        retain(self.db,"c","2027","ladder",[{"team":"A","points":6}])
        with self.assertRaises(ValueError):
            verify_competition(self.db,self.archive,"c")
    def test_old_version_rejected(self):
        data = json.loads(self.archive)
        data["version"] = 1
        del data["rows"]["dribl_retained_sources"]
        with self.assertRaises(ValueError):
            verify_competition(self.db,json.dumps(data),"c")
