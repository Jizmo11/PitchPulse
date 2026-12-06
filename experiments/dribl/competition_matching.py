"""Read-only matching across explicitly selected competition snapshots."""
from fixture_refresh import refresh_plan
from data_adapter import canonical_fixture
from strava_matching import preview

def competition_preview(snapshots, activities, *, year):
    fixtures=[]
    identities={}
    seen=set()
    for snapshot in snapshots:
        competition=snapshot["competition"]
        if not isinstance(competition,str) or not competition.strip() or competition in seen:
            raise ValueError("Invalid or duplicate competition")
        seen.add(competition)
        rows=snapshot["fixtures"]
        refresh_plan([],rows,team=snapshot["team"],year=year)
        for raw in rows:
            f=canonical_fixture(raw)
            fid=f["fixture_id"]
            if fid in identities:
                raise ValueError("Fixture identity repeated across competitions")
            identities[fid]=competition
            fixtures.append(f)
    if not seen:
        raise ValueError("At least one competition required")
    proposals=preview(activities,fixtures,year=year,coverage_complete=False)
    return [dict(p,competition=identities.get(p["fixture_id"])) for p in proposals]
