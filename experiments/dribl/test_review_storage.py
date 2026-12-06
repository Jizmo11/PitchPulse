import sqlite3
import tempfile
import unittest
from pathlib import Path
from review_storage import initialise,load,save,apply_overrides

class ReviewStorageTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        initialise(self.db)
        self.a=dict(activity_id=1,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")
    def tearDown(self):
        self.db.close()
    def test_save_reset(self):
        save(self.db,self.a,action="training")
        self.assertEqual(load(self.db),{1:{"classification":"training"}})
        save(self.db,self.a,action="automatic")
        self.assertEqual(load(self.db),{})
    def test_persistent_reopen(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"review.db"
            with sqlite3.connect(path) as db:
                initialise(db)
                save(db,self.a,action="match",competition="cup")
            db.close()
            with sqlite3.connect(path) as db:
                self.assertEqual(load(db)[1]["competition"],"cup")
            db.close()
    def test_protect_duplicate(self):
        save(self.db,self.a,action="match",competition="cup",fixture_id="f",candidates=[("cup","f")])
        with self.assertRaises(ValueError):
            save(self.db,dict(self.a,activity_id=2),action="match",competition="cup",fixture_id="f",candidates=[("cup","f")])
        self.assertEqual(len(load(self.db)),1)
    def test_override_nonmutating(self):
        save(self.db,self.a,action="training")
        self.assertTrue(apply_overrides([self.a],load(self.db))[0]["manual"])
        self.assertNotIn("manual",self.a)
    def test_invalid_preserves_previous(self):
        save(self.db,self.a,action="training")
        with self.assertRaises(ValueError):
            save(self.db,self.a,action="match",competition="invalid")
        self.assertEqual(load(self.db)[1]["classification"],"training")
