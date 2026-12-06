"""Pure manual review decisions; persistence and UI are separate."""
from strava_matching import instant, LOCAL

def decide(decisions, activity, *, action, competition=None, fixture_id=None, candidates=(), existing_links=None, excluded=False):
    aid=activity.get("activity_id")
    if type(aid) is not int or aid<=0 or activity.get("sport_type")!="Soccer":
        raise ValueError("Invalid football activity")
    if instant(activity["start_date"]).astimezone(LOCAL).year<2027:
        raise ValueError("Historical activity protected")
    if excluded or aid in (existing_links or {}):
        raise ValueError("Excluded or previously linked activity requires separate review")
    result={k:dict(v) for k,v in decisions.items()}
    if action=="automatic":
        result.pop(aid,None)
        return result
    if action=="training":
        if competition is not None or fixture_id is not None:
            raise ValueError("Training cannot have a fixture")
        result[aid]={"classification":"training"}
        return result
    if action!="match" or competition not in ("league","cup","preseason_friendly"):
        raise ValueError("Invalid match decision")
    if fixture_id is not None:
        if competition=="preseason_friendly" or (competition,fixture_id) not in candidates:
            raise ValueError("Fixture must be a verified candidate")
        if fixture_id in (existing_links or {}).values() or any(k!=aid and v.get("fixture_id")==fixture_id for k,v in result.items()):
            raise ValueError("Fixture already linked")
    result[aid]={"classification":"match","competition":competition,"fixture_id":fixture_id}
    return result
