"""Read-only refresh plan for a caller-supplied canonical fixture snapshot."""
from datetime import date
from storage import compact_fixture, VALID_STATUSES
from fixture_matching import normal

def refresh_plan(current, incoming, *, team, year):
    if type(year) is not int or year<2027 or not isinstance(team,str) or not team.strip():
        raise ValueError("Explicit active year and team required")
    def index(rows):
        result={}
        for raw in rows:
            f=compact_fixture(raw)
            fid=f.get("fixture_id")
            if not isinstance(fid,str) or not fid.strip() or fid in result:
                raise ValueError("Missing or duplicate fixture identity")
            if date.fromisoformat(f["date"]).year!=year:
                raise ValueError("Fixture outside active year")
            if normal(team) not in (normal(f["home"]),normal(f["away"])):
                raise ValueError("Fixture outside selected team")
            if f.get("status") is not None and f["status"] not in VALID_STATUSES:
                raise ValueError("Invalid status")
            result[fid]=f
        return result
    old,new=index(current),index(incoming)
    if not new:
        raise ValueError("Empty snapshot cannot establish coverage")
    result=[]
    for fid,f in new.items():
        prior=old.get(fid)
        if prior is None:
            # A different identifier for the same teams and date needs review.
            collision=any(x["date"]==f["date"] and normal(x["home"])==normal(f["home"]) and normal(x["away"])==normal(f["away"]) for x in old.values())
            action="review" if collision else "insert"
        elif any(normal(prior[k])!=normal(f[k]) for k in ("home","away")):
            action="review"
        else:
            action="update" if any(v is not None and prior.get(k)!=v for k,v in f.items()) else "unchanged"
        result.append(dict(fixture_id=fid,action=action))
    for fid in old.keys()-new.keys():
        result.append(dict(fixture_id=fid,action="retain_missing"))
    return sorted(result,key=lambda r:r["fixture_id"])
