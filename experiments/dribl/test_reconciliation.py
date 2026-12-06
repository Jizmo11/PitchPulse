import unittest
from copy import deepcopy
from reconciliation import reconcile

class ReconciliationTests(unittest.TestCase):
    def setUp(self):
        self.rows=[dict(activity_id=1,fixture_id="f",official=dict(goals=2,yellow_cards=0,assists=4))]
    def test_manual_conflict(self):
        manual={1:dict(goals=0,assists=1)}
        before=deepcopy((self.rows,manual))
        row=reconcile(self.rows,manual)[0]
        self.assertEqual(row["effective"],dict(goals=0,yellow_cards=0,assists=1))
        self.assertEqual(row["discrepancies"],dict(goals=dict(manual=0,official=2)))
        self.assertEqual(row["status"],"review")
        self.assertEqual((self.rows,manual),before)
    def test_unknown_and_assists(self):
        row=reconcile(self.rows,{})[0]
        self.assertEqual(row["effective"],dict(goals=2,yellow_cards=0))
        self.assertEqual(row["status"],"ready")
    def test_duplicate_fixture_or_activity(self):
        for other in [dict(self.rows[0],activity_id=2),dict(self.rows[0],fixture_id="g")]:
            self.assertTrue(all(r["status"]=="review" for r in reconcile(self.rows+[other],{})))
    def test_invalid_manual(self):
        self.assertEqual(reconcile(self.rows,{1:dict(goals=-1)})[0]["reason"],"invalid_manual")
    def test_repeat(self):
        self.assertEqual(reconcile(self.rows,{}),reconcile(self.rows,{}))
