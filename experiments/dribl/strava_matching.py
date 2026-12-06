"""Read-only matching for canonical team-scoped fixtures and Strava activities."""
from datetime import datetime, timezone
import re
from zoneinfo import ZoneInfo

LOCAL = ZoneInfo("Australia/Adelaide")

def instant(value):
    dt = datetime.fromisoformat(value.replace("Z","+00:00"))
    if dt.tzinfo is None or dt.utcoffset() is None:
        raise ValueError("Offset-aware timestamp required")
    return dt

def title_hint(name, local):
    """Suggestions only; never create an official fixture link."""
    name = name if isinstance(name, str) else ""
    match = bool(re.search(r"\b(cup|friendly|trial|round|match|vs)\b|\b\d+\s*[-–]\s*\d+\b", name, re.I))
    training = bool(re.search(r"\btraining\b", name, re.I))
    if match and training:
        return "review", "conflicting_title"
    if match:
        return "possible_match", "match_title"
    if training:
        return "possible_training", "training_title"
    if local.weekday() == 5:
        return "possible_match", "saturday"
    return "possible_training", "unmatched_day"

def preview(activities, fixtures, *, year, coverage_complete=False):
    """Fixtures must already be scoped to the selected team and season.
    Inputs: activity_id, sport_type, start_date, optional manual or existing_fixture;
    fixture_id, date (local ISO date), kickoff (offset-aware ISO), status.
    Returns proposals only, never modifies input or database.
    """
    if type(year) is not int or year < 2027:
        raise ValueError("New matching applies from 2027")
    results=[]
    reserved={a["existing_fixture"] for a in activities if a.get("existing_fixture")}
    for a in activities:
        out=dict(activity_id=a["activity_id"],status="unchanged",fixture_id=None,candidates=[])
        results.append(out)
        if a.get("manual") or a.get("existing_fixture") or a.get("sport_type")!="Soccer":
            continue
        try:
            start=instant(a["start_date"])
        except (KeyError,ValueError,TypeError,AttributeError):
            out["status"]="review"
            continue
        local=start.astimezone(LOCAL)
        if local.year!=year:
            continue
        day=local.date().isoformat()
        same=[f for f in fixtures if f.get("date")==day and f.get("status") not in ("cancelled","postponed")]
        if not same:
            hint, reason = title_hint(a.get("name"), local)
            out.update(suggestion=hint, suggestion_reason=reason)
            out["status"]="training" if coverage_complete and hint=="possible_training" else "review"
            continue
        uncertain=False
        for f in same:
            if f.get("status") not in ("scheduled","completed","in_progress"):
                uncertain=True
                continue
            try:
                kick=instant(f["kickoff"])
                if kick.astimezone(LOCAL).date().isoformat()!=day or not f.get("fixture_id"):
                    raise ValueError("Invalid fixture")
                delta=abs((start.astimezone(timezone.utc)-kick.astimezone(timezone.utc)).total_seconds())
                if delta<=3600:
                    out["candidates"].append(f["fixture_id"])
            except (KeyError,ValueError,TypeError,AttributeError):
                uncertain=True
        out["status"]="review"
        if not uncertain and len(out["candidates"])==1 and out["candidates"][0] not in reserved:
            out.update(status="match",fixture_id=out["candidates"][0])
    for out in results:
        fid=out["fixture_id"]
        if fid is not None and sum(fid in other["candidates"] for other in results)>1:
            out.update(status="review",fixture_id=None)
    return results
