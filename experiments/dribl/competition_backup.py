"""Offline competition snapshot verification; never deletes source data."""
import hashlib
import json
import sqlite3
from storage import initialise as init_fixtures
from personal import initialise as init_personal
from active_season import initialise as init_active

from retained_sources import initialise as init_retained

TABLES = (
    ("dribl_fixtures", "competition,season,fixture_id,payload", 4),
    ("dribl_personal", "player,competition,season,fixture,source,payload", 6),
    ("dribl_active_season", "competition,season", 2),
    ("dribl_retained_sources", "competition,season,kind,digest,payload", 5),
)

def snapshot(db, competition):
    if not isinstance(competition, str) or not competition.strip():
        raise ValueError("Competition required")
    # One read transaction for all tables; preserve caller transaction ownership.
    owned = not db.in_transaction
    if owned:
        db.execute("BEGIN")
    try:
        rows = {}
        for table, columns, _ in TABLES:
            rows[table] = [list(row) for row in db.execute(
                f"SELECT {columns} FROM {table} WHERE competition=? ORDER BY {columns}",
                (competition,))]
        return json.dumps(dict(version=2, competition=competition, rows=rows),
                          sort_keys=True, allow_nan=False)
    finally:
        if owned:
            db.rollback()

def verify_competition(db, archive, competition):
    expected = snapshot(db, competition)
    data = json.loads(archive)
    if data != json.loads(expected):
        raise ValueError("Backup differs from source snapshot")
    target = sqlite3.connect(":memory:")
    try:
        init_fixtures(target)
        init_personal(target)
        init_active(target)
        init_retained(target)
        with target:
            for table, columns, count in TABLES:
                placeholders = ",".join("?" for _ in range(count))
                target.executemany(
                    f"INSERT INTO {table} ({columns}) VALUES ({placeholders})",
                    data["rows"][table])
        if snapshot(target, competition) != expected:
            raise ValueError("Restored snapshot differs from source")
        if target.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("Restored database integrity check failed")
    finally:
        target.close()
    if snapshot(db, competition) != expected:
        raise ValueError("Source changed during verification")
    return dict(backup_verified=True, competition=competition,
                counts={table: len(data["rows"][table]) for table, _, _ in TABLES},
                sha256=hashlib.sha256(archive.encode("utf-8")).hexdigest(),
                cleanup_enabled=False, deleted_records=0)
