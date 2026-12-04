"""Pure matching preview; caller supplies season-scoped canonical fixtures."""
from datetime import date
import re
import unicodedata

def normal(value):
    return " ".join(unicodedata.normalize("NFKC",value).casefold().split())

def round_key(value):
    value=normal(value)
    m=re.fullmatch(r"(?:round\s*|r\s*)?(\d+)",value)
    return str(int(m[1])) if m else value

def match_preview(rows, fixtures, *, year):
    if type(year) is not int or not 1900<=year<=2100:
        raise ValueError("Explicit calendar year required")
    result=[]
    for row in rows:
        candidates=[]
        for f in fixtures:
            try:
                d=date.fromisoformat(f["date"])
                label=f"{('Mon','Tue','Wed','Thu','Fri','Sat','Sun')[d.weekday()]} {d.day} {('Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec')[d.month-1]}"
                if d.year!=year or normal(label)!=normal(row["date_label"]):
                    continue
                if not all(normal(f[k])==normal(row[k]) for k in ("home","away")):
                    continue
                if round_key(f["round"])!=round_key(row["round"]):
                    continue
                if not isinstance(f["fixture_id"],str) or not f["fixture_id"].strip():
                    continue
                candidates.append(f["fixture_id"])
            except (KeyError,TypeError,ValueError):
                continue
        result.append(dict(status="matched" if len(candidates)==1 else "ambiguous" if candidates else "unmatched",fixture_id=candidates[0] if len(candidates)==1 else None,candidates=candidates))
    for item in result:
        fid=item["fixture_id"]
        if fid is not None and sum(fid in other["candidates"] for other in result)>1:
            item.update(status="ambiguous",fixture_id=None)
    return result
