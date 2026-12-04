import sqlite3
import unittest
from storage import initialise, import_fixtures, list_fixtures

class StorageTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialise(self.db)
        self.item=dict(fixture_id="test",home="A",away="B",date="2026-04-25",score=[1,2])
    def put(self,item,season="2026"):
        return import_fixtures(self.db,"test",season,[item])
    def test_repeat(self):
        self.assertEqual(self.put(self.item)["inserted"],1)
        self.assertEqual(self.put(self.item)["unchanged"],1)
        self.assertEqual(len(list_fixtures(self.db,"test","2026")),1)
    def test_update(self):
        self.put(self.item)
        self.assertEqual(self.put(dict(self.item,score=[2,2]))["updated"],1)
        self.assertEqual(list_fixtures(self.db,"test","2026")[0]["score"],[2,2])
    def test_missing_score(self):
        self.put(self.item)
        self.put(dict(self.item,score=None))
        self.assertEqual(list_fixtures(self.db,"test","2026")[0]["score"],[1,2])
    def test_seasons(self):
        self.put(self.item)
        self.put(self.item,"2027")
        self.assertEqual(len(list_fixtures(self.db,"test","2027")),1)
    def test_invalid_batch(self):
        with self.assertRaises(ValueError):
            import_fixtures(self.db,"test","2026",[self.item,{}])
        self.assertEqual(list_fixtures(self.db,"test","2026"),[])
