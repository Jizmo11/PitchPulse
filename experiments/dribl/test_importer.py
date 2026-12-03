import unittest
from bs4 import BeautifulSoup
from importer import fixtures, event_type, standings, player_events

def soup(html):
    return BeautifulSoup(html, 'html.parser')

def card(score='2-1'):
    return f'''<div id="fixture-test"><div class="text-level-1">Sat 25 Apr 2026</div>
    <span class="text-level-1 tw-font-medium">Home</span>
    <span class="text-level-1 tw-font-medium">Away</span>
    <div>{score}</div><div>Round 2</div></div>'''

class ImporterTests(unittest.TestCase):
    def test_duplicate(self):
        self.assertEqual(len(fixtures(soup(card()*2))),1)
    def test_conflict(self):
        with self.assertRaises(ValueError):
            fixtures(soup(card()+card('3-1')))
    def test_pending_score(self):
        self.assertIsNone(fixtures(soup(card('Pending')))[0]['score'])
    def test_missing_teams(self):
        with self.assertRaises(ValueError):
            fixtures(soup('<div id="fixture-test"></div>'))
    def test_goal(self):
        self.assertEqual(event_type(soup('<img src="/ball-black.abc.svg">')),'goal')
    def test_unknown(self):
        self.assertEqual(event_type(soup('<img src="/other.svg">')),'unknown')
    def test_missing_icon(self):
        self.assertEqual(event_type(soup('<span>84</span>')),'unknown')
    def test_yellow(self):
        import base64
        data=base64.b64encode(b'<svg><rect fill="#f2c453"/></svg>').decode()
        self.assertEqual(event_type(soup(f'<img src="data:image/svg+xml;base64,{data}">')),'yellow_card')
    def test_empty(self):
        self.assertEqual(fixtures(soup('')),[])
        self.assertEqual(standings(soup('')),[])
        self.assertEqual(player_events(soup(''),'test'),[])
if __name__=='__main__':
    unittest.main()
