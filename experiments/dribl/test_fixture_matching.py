import unittest
from fixture_matching import match_preview

ROW=dict(date_label="Fri 17 Apr",home="Team A",away="Team B",round="R1")
FIX=dict(date="2026-04-17",home="team a",away="Team B",round="Round 1",fixture_id="f")

class MatchingTests(unittest.TestCase):
    def test_exact(self):
        self.assertEqual(match_preview([ROW],[FIX],year=2026)[0]["fixture_id"],"f")
    def test_wrong_year(self):
        self.assertEqual(match_preview([ROW],[FIX],year=2027)[0]["status"],"unmatched")
    def test_wrong_round(self):
        self.assertEqual(match_preview([ROW],[dict(FIX,round="R2")],year=2026)[0]["status"],"unmatched")
    def test_ambiguous(self):
        self.assertEqual(match_preview([ROW],[FIX,dict(FIX,fixture_id="g")],year=2026)[0]["status"],"ambiguous")
    def test_duplicate_rows(self):
        self.assertTrue(all(x["status"]=="ambiguous" for x in match_preview([ROW,ROW],[FIX],year=2026)))
    def test_swapped_teams(self):
        self.assertEqual(match_preview([ROW],[dict(FIX,home="Team B",away="Team A")],year=2026)[0]["status"],"unmatched")
