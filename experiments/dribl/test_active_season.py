import sqlite3
import unittest
from storage import initialise as init_fixtures, list_fixtures
from active_season import initialise, active_season, switch_season, automatic_import

class ActiveSeasonTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        init_fixtures(self.db)
        initialise(self.db)
        self.fixture=dict(fixture_id="f",home="A",away="B",date="2026-04-01")

    def test_unconfigured_import_rejected(self):
        with self.assertRaises(ValueError):
            automatic_import(self.db,"c","2026",[self.fixture])

    def test_switch_retains_history(self):
        switch_season(self.db,"c","2026",expected_previous=None)
        automatic_import(self.db,"c","2026",[self.fixture])
        switch_season(self.db,"c","2027",expected_previous="2026")
        self.assertEqual(active_season(self.db,"c"),"2027")
        self.assertEqual(len(list_fixtures(self.db,"c","2026")),1)
        with self.assertRaises(ValueError):
            automatic_import(self.db,"c","2026",[self.fixture])
        automatic_import(self.db,"c","2027",[{**self.fixture,"date":"2027-04-01"}])
        self.assertEqual(len(list_fixtures(self.db,"c","2027")),1)

    def test_stale_switch_rejected(self):
        switch_season(self.db,"c","2026",expected_previous=None)
        with self.assertRaises(ValueError):
            switch_season(self.db,"c","2027",expected_previous="2025")
        with self.assertRaises(ValueError):
            switch_season(self.db,"c","2027",expected_previous=None)
        self.assertEqual(active_season(self.db,"c"),"2026")

    def test_competition_isolation(self):
        switch_season(self.db,"a","2026",expected_previous=None)
        switch_season(self.db,"b","2027",expected_previous=None)
        self.assertEqual(active_season(self.db,"a"),"2026")
        self.assertEqual(active_season(self.db,"b"),"2027")
