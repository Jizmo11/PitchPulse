"""Read-only Dribl saved-page parser; no network or database writes."""
from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser
import re

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables = []
        self.table = self.row = self.cell = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "table":
            self.table = []
        elif tag == "tr" and self.table is not None:
            self.row = []
        elif tag in ("td","th") and self.row is not None:
            self.cell = {"text":"","classes":a.get("class","").split(),"icons":[]}
        elif tag == "svg" and self.cell is not None:
            self.cell["icons"].append((a.get("data-icon"),a.get("class","")))
    def handle_data(self, data):
        if self.cell is not None:
            self.cell["text"] += data
    def handle_endtag(self, tag):
        if tag in ("td","th") and self.cell is not None:
            self.cell["text"] = " ".join(self.cell["text"].split())
            self.row.append(self.cell)
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.table.append(self.row)
            self.row = None
        elif tag == "table" and self.table is not None:
            self.tables.append(self.table)
            self.table = None

def tables_from_bytes(raw):
    if len(raw)>40*1024*1024:
        raise ValueError("File too large")
    if raw.lstrip().startswith(b"<"):
        html = raw.decode("utf-8-sig")
    else:
        msg = BytesParser(policy=policy.default).parsebytes(raw)
        parts = [p for p in msg.walk() if p.get_content_type()=="text/html"]
        if len(parts)!=1:
            raise ValueError("Expected one HTML document")
        html = parts[0].get_content()
    parser = Tables()
    parser.feed(html)
    parser.close()
    return parser.tables

def number(cell):
    value = cell["text"]
    if not re.fullmatch(r"[0-9]+",value):
        raise ValueError("Missing or invalid statistic")
    return int(value)

def flag(cell):
    icons = [i[0] for i in cell["icons"]]
    if icons == ["check"]:
        return 1
    if icons in (["xmark"],["times"]):
        return 0
    raise ValueError("Unknown appearance marker")

def member(raw):
    candidates = [t for t in tables_from_bytes(raw) if t and [c["text"] for c in t[0][:9]]==["Round","Date","Competition","League","Home Team","","Away Team","P","S"]]
    if len(candidates)!=1:
        raise ValueError("Expected one member table")
    table = candidates[0]
    h = table[0]
    if len(h)!=13 or not all(any(icon==expected and color in classes for icon,classes in h[i]["icons"]) for i,expected,color in ((9,"futbol",""),(10,"rectangle-vertical","amber--text"),(11,"rectangle-vertical","red--text"))):
        raise ValueError("Unknown member columns")
    rows = []
    seen = set()
    for r in table[1:]:
        if len(r)==5 and not r[0]["text"]:
            continue
        if len(r)!=13 or not all(c["text"] for c in r[:7]):
            raise ValueError("Incomplete member row")
        values = [c["text"] for c in r[:7]]
        key = tuple(values[:5]+values[6:7])
        if key in seen:
            raise ValueError("Duplicate member row")
        seen.add(key)
        row = dict(zip(("round","date_label","competition","league","home","result","away"),values))
        row.update(played=flag(r[7]),started=flag(r[8]),goals=number(r[9]),yellow_cards=number(r[10]),red_cards=number(r[11]))
        if row["started"]>row["played"]:
            raise ValueError("Invalid appearance")
        rows.append(row)
    if not rows:
        raise ValueError("Empty member table")
    return rows

def ladder(raw):
    candidates = [t for t in tables_from_bytes(raw) if t and [c["text"] for c in t[0][1:5]]==["P","W","D","L"] and any(c["text"]=="Pts" for c in t[0])]
    if len(candidates)!=1:
        raise ValueError("Expected one ladder table")
    table = candidates[0]
    rows = []
    seen = set()
    for r in table[1:]:
        if len(r)<8 or not r[2]["text"]:
            raise ValueError("Incomplete ladder row")
        row = dict(position=number(r[0]),team=r[2]["text"])
        for label,key in (("P","played"),("W","won"),("D","drawn"),("L","lost"),("Pts","points")):
            cells = [c for c in r if label in c["classes"]]
            if len(cells)!=1:
                raise ValueError("Unknown ladder columns")
            row[key]=number(cells[0])
        if row["team"] in seen or row["position"]!=len(rows)+1:
            raise ValueError("Duplicate team or unexpected position")
        seen.add(row["team"])
        rows.append(row)
    if not rows:
        raise ValueError("Empty ladder")
    return dict(division=table[0][0]["text"],rows=rows)
