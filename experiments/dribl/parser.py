"""Offline fixture table prototype; no network access."""
from html.parser import HTMLParser
import re

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=[]; self.row=None; self.cell=None
    def handle_starttag(self, tag, attrs):
        if tag=="tr": self.row=[]
        if tag in ("td","th") and self.row is not None: self.cell=[]
    def handle_data(self, data):
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self, tag):
        if tag in ("td","th") and self.cell is not None:
            self.row.append(" ".join(" ".join(self.cell).split())); self.cell=None
        if tag=="tr" and self.row is not None:
            self.rows.append(self.row); self.row=None

def parse(html):
    p=Tables(); p.feed(html)
    fields={"date":"date","match date":"date","home":"home","home team":"home","away":"away","away team":"away","round":"round","venue":"venue","kickoff":"kickoff","score":"score","result":"score","match id":"match_id"}
    header=None; out=[]; seen=set()
    for row in p.rows:
        keys=[fields.get(x.lower()) for x in row]
        if {"date","home","away"}.issubset(keys):
            header=keys; continue
        if not header or len(row)!=len(header): continue
        item={k:v for k,v in zip(header,row) if k}
        if not all(item.get(k) for k in ("date","home","away")): continue
        key=item.get("match_id") or tuple(item[k] for k in ("date","home","away"))
        if key in seen: continue
        seen.add(key); out.append(item)
    return out

if __name__=="__main__":
    import sys,json
    from pathlib import Path
    print(json.dumps(parse(Path(sys.argv[1]).read_text(encoding="utf-8")),indent=2))
