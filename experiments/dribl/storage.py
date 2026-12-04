"""Experimental storage; caller supplies a persistent database connection."""
import json

FIXTURE_FIELDS = ('fixture_id','home','away','date','kickoff','round','venue','score','status')
VALID_STATUSES = frozenset(('scheduled','completed','in_progress','postponed','cancelled','rescheduled','unknown'))

def compact_fixture(item):
    return {k: item[k] for k in FIXTURE_FIELDS if k in item}


def initialise(db):
    db.execute("""CREATE TABLE IF NOT EXISTS dribl_fixtures (
        competition TEXT NOT NULL, season TEXT NOT NULL,
        fixture_id TEXT NOT NULL, payload TEXT NOT NULL,
        PRIMARY KEY (competition, season, fixture_id))""")

def import_fixtures(db, competition, season, fixtures, *, active_season=None, automatic=False):
    if automatic and (not active_season or season != active_season):
        raise ValueError('Automatic imports must target the active season')
    fixtures = [compact_fixture(item) for item in fixtures]
    if not competition or not season or not fixtures:
        raise ValueError("Competition, season and nonempty fixtures required")
    seen=set()
    for item in fixtures:
        key=item.get("fixture_id")
        if not key or key in seen or not all(item.get(k) for k in ("home","away","date")):
            raise ValueError("Invalid or duplicate fixture")
        if item.get('status') is not None and item['status'] not in VALID_STATUSES:
            raise ValueError('Invalid fixture status')
        seen.add(key)
    counts=dict(inserted=0,updated=0,unchanged=0)
    with db:
        for item in fixtures:
            key=(competition,season,item["fixture_id"])
            row=db.execute("SELECT payload FROM dribl_fixtures WHERE competition=? AND season=? AND fixture_id=?",key).fetchone()
            merged=compact_fixture(json.loads(row[0])) if row else {}
            changed_date = bool(merged) and merged.get('date') != item['date']
            if changed_date or item.get('status') in ('postponed','cancelled','rescheduled'):
                merged.pop('kickoff',None)
                merged.pop('score',None)
                merged['status']='unknown'
            merged.update({k:v for k,v in item.items() if v is not None})
            payload=json.dumps(merged,sort_keys=True)
            if row and row[0]==payload:
                counts["unchanged"]+=1
                continue
            db.execute("INSERT INTO dribl_fixtures VALUES (?,?,?,?) ON CONFLICT(competition,season,fixture_id) DO UPDATE SET payload=excluded.payload",(*key,payload))
            counts["updated" if row else "inserted"]+=1
    return counts

def list_fixtures(db,competition,season):
    rows=db.execute("SELECT payload FROM dribl_fixtures WHERE competition=? AND season=?",(competition,season))
    return sorted((json.loads(r[0]) for r in rows),key=lambda x:(x["date"],x["fixture_id"]))
