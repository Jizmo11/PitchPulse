"""Offline archive prototype. No deletion or production integration."""
import json
from storage import list_fixtures, import_fixtures
from personal import matches, save

def export_season(db, player, competition, season):
    return json.dumps(dict(version=1, player=player, competition=competition,
        season=season, fixtures=list_fixtures(db,competition,season),
        personal=matches(db,player,competition,season)), sort_keys=True)

def restore_empty(db, archive, player, competition, season):
    data=json.loads(archive)
    if (data.get("version"),data.get("player"),data.get("competition"),data.get("season")) != (1,player,competition,season):
        raise ValueError("Archive identity or version mismatch")
    if list_fixtures(db,competition,season) or matches(db,player,competition,season):
        raise ValueError("Restore requires an empty target")
    # Existing storage functions commit internally. Stage in a temporary
    # database, then copy validated rows in one target transaction.
    import sqlite3
    from storage import initialise as init_fixtures
    from personal import initialise as init_personal
    stage=sqlite3.connect(":memory:")
    try:
        init_fixtures(stage)
        init_personal(stage)
        if data["fixtures"]:
            import_fixtures(stage,competition,season,data["fixtures"])
        seen=set()
        for row in data["personal"]:
            fixture=row["fixture"]
            if fixture in seen:
                raise ValueError("Duplicate personal fixture")
            seen.add(fixture)
            for source in ("official","manual"):
                if row[source]:
                    save(stage,player,competition,season,fixture,source,row[source])
        with db:
            db.executemany("INSERT INTO dribl_fixtures VALUES (?,?,?,?)",stage.execute("SELECT * FROM dribl_fixtures"))
            db.executemany("INSERT INTO dribl_personal VALUES (?,?,?,?,?,?)",stage.execute("SELECT * FROM dribl_personal"))
    finally:
        stage.close()

def rollover_preview(db, player, competition, old_season, new_season):
    if not old_season or not new_season or old_season == new_season:
        raise ValueError("Distinct seasons required")
    return dict(previous_season=old_season, proposed_active_season=new_season,
        retained_fixtures=len(list_fixtures(db,competition,old_season)),
        retained_personal_matches=len(matches(db,player,competition,old_season)),
        deleted_records=0)
