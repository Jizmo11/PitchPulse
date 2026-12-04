"""Verify a player-scoped archive against current records without source writes."""
import hashlib
import json
import sqlite3
from archive import export_season, restore_empty
from storage import initialise as init_fixtures
from personal import initialise as init_personal

def verify_backup(db, archive, player, competition, season):
    expected = json.loads(export_season(db, player, competition, season))
    supplied = json.loads(archive)
    if supplied != expected:
        raise ValueError("Archive does not match current source records")
    target = sqlite3.connect(":memory:")
    try:
        init_fixtures(target)
        init_personal(target)
        restore_empty(target, archive, player, competition, season)
        recovered = json.loads(export_season(target, player, competition, season))
        if recovered != expected:
            raise ValueError("Restored archive does not match source")
    finally:
        target.close()
    return dict(backup_verified=True, player=player, competition=competition,
                season=season, fixtures=len(expected["fixtures"]),
                personal_matches=len(expected["personal"]),
                sha256=hashlib.sha256(archive.encode("utf-8")).hexdigest(),
                cleanup_enabled=False, deleted_records=0)
