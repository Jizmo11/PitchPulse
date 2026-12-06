import unittest
from server import app

class ReviewAssetTests(unittest.TestCase):
    def test_review_scripts_served(self):
        with app.test_client() as client:
            for name, symbol in [('dribl-review-control.js','SXIReviewControl'), ('dribl-local-review.js','SXILocalReview')]:
                with self.subTest(name=name):
                    response = client.get('/' + name + '?v=160')
                    self.assertEqual(response.status_code, 200)
                    self.assertIn('javascript', response.content_type)
                    self.assertIn(symbol.encode(), response.data)
                    response.close()
