import unittest
from email.message import EmailMessage
from member_ladder import member, ladder

def table(header, row):
    return ("<table><tr>"+ "".join("<th>"+x+"</th>" for x in header)+"</tr><tr>"+ "".join("<td>"+x+"</td>" for x in row)+"</tr></table>").encode()

def icon(name,cls=""):
    return '<svg data-icon="'+name+'" class="'+cls+'"></svg>'

HEADER=["Round","Date","Competition","League","Home Team","","Away Team","P","S",icon("futbol"),icon("rectangle-vertical","amber--text"),icon("rectangle-vertical","red--text"),"TD"]
ROW=["R1","Fri 17 Apr","League","Division","A","1 - 0","B",icon("check"),icon("check"),"1","0","0","0"]

class MemberLadderTests(unittest.TestCase):
    def test_member(self):
        result=member(table(HEADER,ROW))
        self.assertEqual(result[0]["goals"],1)
        self.assertEqual(result[0]["played"],1)
    def test_mht(self):
        msg=EmailMessage()
        msg.set_content(table(HEADER,ROW).decode(),subtype="html")
        msg.add_related(b"image",maintype="image",subtype="png")
        self.assertEqual(member(msg.as_bytes())[0]["started"],1)
    def test_invalid(self):
        with self.assertRaises(ValueError):
            member(table(HEADER,ROW[:-1]))
        with self.assertRaises(ValueError):
            member(b"<html></html>")
    def test_ladder(self):
        html=b'<table><tr><th>Division</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr><tr><td>1</td><td></td><td>A</td><td class="P">2</td><td class="W">2</td><td class="D">0</td><td class="L">0</td><td class="Pts">3</td></tr></table>'
        self.assertEqual(ladder(html)["rows"][0]["points"],3)
