"""Bridge existing offline fixture storage and raw Strava API records."""
from datetime import date, datetime, time
import re
from storage import list_fixtures
from fixture_matching import normal, match_preview
from strava_matching import LOCAL, preview

def team_fixtures(db, competition, season, team):
    if not all(isinstance(x,str) and x.strip() for x in (competition,season,team)):
        raise ValueError("Explicit competition, season and team required")
    return [f for f in list_fixtures(db,competition,season)
            if normal(team) in (normal(f["home"]),normal(f["away"]))]

def canonical_fixture(f):
    out=dict(f)
    kickoff=f.get("kickoff")
    if isinstance(kickoff,str) and re.fullmatch(r"[0-9]{2}:[0-9]{2}",kickoff):
        try:
            dt=datetime.combine(date.fromisoformat(f["date"]),time.fromisoformat(kickoff))
            a=dt.replace(tzinfo=LOCAL,fold=0)
            b=dt.replace(tzinfo=LOCAL,fold=1)
            out["kickoff"]=a.isoformat() if a.utcoffset()==b.utcoffset() else None
        except ValueError:
            out["kickoff"]=None
    return out

def member_preview(db, rows, *, competition, season, team, year):
    return match_preview(rows,team_fixtures(db,competition,season,team),year=year)

def activity_preview(db, raw_activities, *, competition, season, team, year, fixture_statuses, manual_ids, existing_links):
    """Preview only: infer status for ordinary fixtures without explicit status."""
    fixtures=[]
    for f in team_fixtures(db,competition,season,team):
        item=canonical_fixture(f)
        stored=f.get("status")
        supplied=fixture_statuses.get(f["fixture_id"])
        item["status"]=stored if supplied is None or supplied==stored else (supplied if stored is None else "unknown")
        if item["status"] is None:
            score = item.get("score")
            valid_score = (isinstance(score, (list, tuple)) and len(score) == 2
                           and all(type(n) is int and n >= 0 for n in score))
            item["status"] = "completed" if valid_score else "scheduled"
        fixtures.append(item)
    activities=[]
    seen=set()
    for a in raw_activities:
        aid=a.get("id")
        if type(aid) is not int or aid<=0 or aid in seen:
            raise ValueError("Invalid or duplicate Strava activity ID")
        seen.add(aid)
        activities.append(dict(activity_id=aid,sport_type=a.get("sport_type"),start_date=a.get("start_date"),name=a.get("name"),manual=aid in manual_ids,existing_fixture=existing_links.get(aid)))
    # Reserve links even when their activities are not in this sync batch.
    for aid,fid in existing_links.items():
        if aid not in seen and fid:
            activities.append(dict(activity_id=aid,existing_fixture=fid))
    return [r for r in preview(activities,fixtures,year=year,coverage_complete=False) if r["activity_id"] in seen]
