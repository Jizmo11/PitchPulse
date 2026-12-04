import os
import unittest
from unittest.mock import patch
with patch.dict(os.environ, {"PITCHPULSE_SECRET_KEY": "test-only-secret-" * 4}):
    import server

class PreviewEndpointTests(unittest.TestCase):
    def setUp(self):
        self.client = server.app.test_client()
        self.origin = {"Origin": "https://localhost"}
        self.payload = dict(competition="c", season="s", team="A", year=2027,
            fixtures=[dict(fixture_id="f", home="A", away="B", date="2027-04-10", kickoff="15:00")],
            activities=[dict(id=123, sport_type="Soccer", start_date="2027-04-10T05:15:00Z")],
            manual_ids=[], existing_links={})
    def post(self, headers=None):
        return self.client.post("/api/dribl/matching-preview", json=self.payload,
            base_url="https://localhost", headers=self.origin if headers is None else headers)
    def test_auth_and_origin(self):
        self.assertEqual(self.post({}).status_code, 403)
        with patch.object(server, "token_cookie", return_value=None):
            self.assertEqual(self.post().status_code, 401)
    @patch.object(server, "token_cookie", return_value={"refresh_token":"test"})
    def test_preview(self, _):
        r = self.post()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json["proposals"][0]["fixture_id"], "f")
        self.assertTrue(r.json["read_only"])
        self.assertEqual(r.headers["Cache-Control"], "no-store")
        self.payload["fixtures"] = []
        self.assertEqual(self.post().json["proposals"][0]["status"], "review")
    @patch.object(server, "token_cookie", return_value={"refresh_token":"test"})
    def test_manual_and_links(self, _):
        self.payload["manual_ids"] = [123]
        self.assertEqual(self.post().json["proposals"][0]["status"], "unchanged")
        self.payload["manual_ids"] = []
        self.payload["existing_links"] = {"456":"f"}
        self.assertEqual(self.post().json["proposals"][0]["status"], "review")
    @patch.object(server, "token_cookie", return_value={"refresh_token":"test"})
    def test_invalid(self, _):
        self.payload["year"] = 2026
        self.assertEqual(self.post().status_code, 400)
