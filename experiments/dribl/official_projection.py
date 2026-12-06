"""Read-only projection of official statistics onto recognised fixtures."""
from datetime import date
from fixture_matching import normal

def project(proposals, fixtures, player_rows, *, team, player_id, year):
    if type(year) is not int or year < 2027 or not team or not player_id:
        raise ValueError("Explicit active year, team and player identity required")
    result=[]
    for p in proposals:
        if p.get("status") != "match" or not p.get("fixture_id"):
            continue
        fid=p["fixture_id"]
        if sum(q.get("fixture_id")==fid for q in proposals)!=1:
            continue
        candidates=[f for f in fixtures if f.get("fixture_id")==fid]
        if len(candidates)!=1:
            continue
        f=candidates[0]
        try:
            if date.fromisoformat(f["date"]).year!=year or f.get("status")!="completed":
                continue
            home=normal(f["home"])==normal(team)
            away=normal(f["away"])==normal(team)
            if home==away:
                continue
        except (KeyError,TypeError,ValueError):
            continue
        score=f.get("score")
        if not isinstance(score,(list,tuple)) or len(score)!=2 or any(type(n) is not int or n<0 for n in score):
            continue
        row=dict(activity_id=p["activity_id"],fixture_id=fid,opponent=f["away"] if home else f["home"],
                 goals_for=score[0 if home else 1],goals_against=score[1 if home else 0],official={})
        stats=[s for s in player_rows if s.get("fixture_id")==fid and s.get("player_id")==player_id]
        if len(stats)==1 and stats[0].get("coverage_complete") is True:
            for key in ("goals","yellow_cards","red_cards"):
                n=stats[0].get(key)
                if type(n) is int and n>=0:
                    row["official"][key]=n
        result.append(row)
    return result
