import sqlite3
import unittest
from unittest.mock import patch
from personal import initialise, save, matches
from retained_sources import initialise as init_sources
from import_saved import import_saved

class ImportTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        initialise(self.db)
        init_sources(self.db)
        self.db.execute("CREATE TABLE dribl_fixtures (competition TEXT, season TEXT, fixture_id TEXT)")
        self.db.execute("INSERT INTO dribl_fixtures VALUES ('c','s','f')")
        self.db.commit()
        self.addCleanup(self.db.close)
    def run_import(self, ids):
        rows=[dict(played=1,started=1,goals=2,yellow_cards=1,red_cards=0) for _ in ids]
        with patch("import_saved.member",return_value=rows),patch("import_saved.ladder",return_value={"rows":[{"team":"A","points":3}]}):
            return import_saved(self.db,player="p",competition="c",season="s",member_bytes=b"",ladder_bytes=b"",fixture_ids=ids)
    def test_repeat_and_manual(self):
        save(self.db,"p","c","s","f","manual",{"goals":1,"assists":3})
        self.run_import(["f"])
        self.run_import(["f"])
        row=matches(self.db,"p","c","s")[0]
        self.assertEqual(row["effective"]["goals"],1)
        self.assertEqual(row["effective"]["assists"],3)
        self.assertEqual(row["discrepancies"]["goals"]["official"],2)
        self.assertEqual(self.db.execute("SELECT count(*) FROM dribl_retained_sources").fetchone()[0],1)
    def test_rollback(self):
        with self.assertRaises(ValueError):
            self.run_import(["f","missing"])
        self.assertEqual(matches(self.db,"p","c","s"),[])
        self.assertEqual(self.db.execute("SELECT count(*) FROM dribl_retained_sources").fetchone()[0],0)
