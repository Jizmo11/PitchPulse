"""Read-only retention inventory. Never deletes records."""
from active_season import active_season

def preview(db, competition):
    active=active_season(db,competition)
    fixtures=dict(db.execute("SELECT season, COUNT(*) FROM dribl_fixtures WHERE competition=? GROUP BY season",(competition,)))
    personal=dict(db.execute("SELECT season, COUNT(*) FROM (SELECT DISTINCT season,player,fixture FROM dribl_personal WHERE competition=?) GROUP BY season",(competition,)))
    rows=[]
    for season in sorted(set(fixtures)|set(personal)|({active} if active else set())):
        rows.append(dict(season=season,status="active" if season==active else ("historical" if active else "unclassified"),retained_fixtures=fixtures.get(season,0),retained_personal_matches=personal.get(season,0),deletion_candidates=0))
    return dict(competition=competition,active_season=active,seasons=rows,backup_verified=False,cleanup_enabled=False,deleted_records=0,unassessed=["raw archives","ladder data","GPS data"])
