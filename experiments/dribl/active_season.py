"""Offline active-season management; no destructive operations."""
from storage import import_fixtures

def initialise(db):
    db.execute("""CREATE TABLE IF NOT EXISTS dribl_active_season (
        competition TEXT PRIMARY KEY, season TEXT NOT NULL)""")

def active_season(db, competition):
    row=db.execute("SELECT season FROM dribl_active_season WHERE competition=?", (competition,)).fetchone()
    return row[0] if row else None

def switch_season(db, competition, season, *, expected_previous):
    if not isinstance(competition,str) or not competition.strip() or not isinstance(season,str) or not season.strip():
        raise ValueError("Competition and season required")
    with db:
        db.execute("INSERT OR IGNORE INTO dribl_active_season VALUES (?,?)", (competition,season)) if expected_previous is None else None
        if expected_previous is None:
            # An existing selection must not be silently replaced.
            if active_season(db,competition)!=season:
                raise ValueError("Active season changed")
        else:
            result=db.execute("UPDATE dribl_active_season SET season=? WHERE competition=? AND season=?", (season,competition,expected_previous))
            if result.rowcount!=1:
                raise ValueError("Active season changed")
    return season

def automatic_import(db, competition, season, fixtures):
    selected=active_season(db,competition)
    if selected is None or selected!=season:
        raise ValueError("Automatic import requires the active season")
    return import_fixtures(db,competition,season,fixtures,active_season=selected,automatic=True)
