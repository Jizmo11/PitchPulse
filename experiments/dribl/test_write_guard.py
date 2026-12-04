from retained_sources import initialise as init_retained, retain
import os
import sqlite3
import tempfile
import unittest
from write_guard import write_reservation, verify_reserved
from competition_backup import snapshot
from storage import initialise as init_fixtures, import_fixtures
from personal import initialise as init_personal
from active_season import initialise as init_active

class WriteGuardTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = os.path.join(directory.name,"test.sqlite")
        self.db = sqlite3.connect(path,timeout=0)
        self.other = sqlite3.connect(path,timeout=0)
        self.addCleanup(self.db.close)
        self.addCleanup(self.other.close)
        init_fixtures(self.db)
        init_personal(self.db)
        init_active(self.db)
        init_retained(self.db)
        self.fixture = dict(fixture_id="f",home="A",away="B",date="2026-04-01")
    def test_competing_import_blocked(self):
        with write_reservation(self.db):
            with self.assertRaises(sqlite3.OperationalError):
                import_fixtures(self.other,"c","2026",[self.fixture])
        import_fixtures(self.other,"c","2026",[self.fixture])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM dribl_fixtures").fetchone()[0],1)
    def test_existing_writer_blocks_reservation(self):
        self.other.execute("BEGIN IMMEDIATE")
        try:
            with self.assertRaises(sqlite3.OperationalError):
                with write_reservation(self.db):
                    self.fail("Reservation should not be acquired")
        finally:
            self.other.rollback()
    def test_rollback_and_release(self):
        with self.assertRaises(RuntimeError):
            with write_reservation(self.db):
                self.db.execute("INSERT INTO dribl_active_season VALUES (?,?)",("c","2026"))
                raise RuntimeError("synthetic failure")
        self.assertEqual(self.other.execute("SELECT COUNT(*) FROM dribl_active_season").fetchone()[0],0)
        with write_reservation(self.other):
            pass
    def test_nested_rejected(self):
        with write_reservation(self.db):
            with self.assertRaises(ValueError):
                with write_reservation(self.db):
                    pass
            self.assertTrue(self.db.in_transaction)
    def test_verify_reserved(self):
        archive = snapshot(self.db,"c")
        result = verify_reserved(self.db,archive,"c")
        self.assertTrue(result["backup_verified"])
        self.assertFalse(result["cleanup_enabled"])
        self.assertFalse(self.db.in_transaction)
        with self.assertRaises(ValueError):
            verify_reserved(self.db,"{}","c")
        with write_reservation(self.other):
            pass
