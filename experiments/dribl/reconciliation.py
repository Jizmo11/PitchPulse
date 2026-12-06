"""Pure reconciliation preview; no persistence or modification of input."""
FIELDS=("goals","yellow_cards","red_cards","assists")
def reconcile(projected, manual):
    result=[]
    for row in projected:
        aid=row["activity_id"]
        fid=row["fixture_id"]
        if sum(r["activity_id"]==aid or r["fixture_id"]==fid for r in projected)!=1:
            result.append(dict(activity_id=aid,fixture_id=fid,status="review",reason="duplicate_link"))
            continue
        official={k:v for k,v in row.get("official",{}).items()
                  if k in FIELDS and k!="assists" and type(v) is int and v>=0}
        existing=manual.get(aid,{})
        if not isinstance(existing,dict) or any(k in FIELDS and (type(v) is not int or v<0) for k,v in existing.items()):
            result.append(dict(activity_id=aid,fixture_id=fid,status="review",reason="invalid_manual"))
            continue
        protected={k:v for k,v in existing.items() if k in FIELDS}
        conflicts={k:dict(manual=v,official=official[k]) for k,v in protected.items() if k in official and official[k]!=v}
        result.append(dict(activity_id=aid,fixture_id=fid,status="review" if conflicts else "ready",
                           official=official,manual=protected,effective={**official,**protected},
                           discrepancies=conflicts))
    return result
