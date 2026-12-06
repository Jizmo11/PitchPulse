"""Compose the offline Dribl pipeline without writing any records."""
from fixture_refresh import refresh_plan
from strava_matching import preview
from official_projection import project
from reconciliation import reconcile
from data_adapter import canonical_fixture

def integration_preview(current, incoming, activities, player_rows, manual, *, team, player_id, year):
    plan=refresh_plan(current,incoming,team=team,year=year)
    # Missing and conflicting records cannot establish fresh matching evidence.
    accepted={r["fixture_id"] for r in plan if r["action"] in ("insert","update","unchanged")}
    fixtures=[canonical_fixture(f) for f in incoming if f["fixture_id"] in accepted]
    proposals=preview(activities,fixtures,year=year,coverage_complete=False)
    official=project(proposals,fixtures,player_rows,team=team,player_id=player_id,year=year)
    return dict(read_only=True,coverage_complete=False,refresh=plan,proposals=proposals,
                official=official,reconciliation=reconcile(official,manual))
