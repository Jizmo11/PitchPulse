import unittest
from manual_review import decide

class ManualReviewTests(unittest.TestCase):
    def setUp(self):
        self.a=dict(activity_id=1,sport_type="Soccer",start_date="2027-04-10T05:15:00Z")
    def test_confirm_and_reset(self):
        original={2:{"classification":"training"}}
        confirmed=decide(original,self.a,action="match",competition="cup",fixture_id="f",candidates=[("cup","f")])
        self.assertEqual(confirmed[1]["fixture_id"],"f")
        self.assertEqual(decide(confirmed,self.a,action="automatic"),original)
        self.assertNotIn(1,original)
    def test_friendly(self):
        self.assertIsNone(decide({},self.a,action="match",competition="preseason_friendly")[1]["fixture_id"])
    def test_training(self):
        self.assertEqual(decide({},self.a,action="training")[1],{"classification":"training"})
    def test_wrong_candidate(self):
        with self.assertRaises(ValueError):
            decide({},self.a,action="match",competition="cup",fixture_id="f",candidates=[("league","f")])
    def test_duplicate(self):
        with self.assertRaises(ValueError):
            decide({},self.a,action="match",competition="cup",fixture_id="f",candidates=[("cup","f")],existing_links={2:"f"})
    def test_protected(self):
        for kwargs in ({"excluded":True},{"existing_links":{1:"f"}}):
            with self.assertRaises(ValueError):
                decide({},self.a,action="training",**kwargs)
        with self.assertRaises(ValueError):
            decide({},dict(self.a,start_date="2026-04-10T05:15:00Z"),action="training")
