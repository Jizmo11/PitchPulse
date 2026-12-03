import unittest
from parser import parse
class ParserTest(unittest.TestCase):
    def test_table(self):
        row="<tr><td>2026-05-01</td><td>Home</td><td>Away</td><td>1-1</td></tr>"
        html="<table><tr><th>Date</th><th>Home Team</th><th>Away Team</th><th>Score</th></tr>"+row*2+"</table>"
        self.assertEqual(parse(html),[{"date":"2026-05-01","home":"Home","away":"Away","score":"1-1"}])
    def test_empty(self):
        self.assertEqual(parse('<div id="app"></div>'),[])
if __name__=="__main__": unittest.main()
