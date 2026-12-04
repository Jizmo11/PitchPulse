"""Offline import into prototype tables; explicit fixture mappings required."""
import json
import hashlib
from member_ladder import member, ladder

def import_saved(db, *, player, competition, season, member_bytes, ladder_bytes, fixture_ids):
    if not all(isinstance(v,str) and v.strip() for v in (player,competition,season)):
        raise ValueError("Explicit import identity required")
    matches = member(member_bytes)
    standings = ladder(ladder_bytes)
    if len(fixture_ids)!=len(matches) or len(set(fixture_ids))!=len(matches):
        raise ValueError("One unique confirmed fixture ID per member row required")
    if not all(isinstance(v,str) and v.strip() for v in fixture_ids):
        raise ValueError("Invalid fixture ID")
    if db.in_transaction:
        raise ValueError("Import requires an idle connection")
    payload = json.dumps(standings["rows"],sort_keys=True,allow_nan=False)
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    db.execute("BEGIN IMMEDIATE")
    try:
        for fixture, row in zip(fixture_ids,matches):
            if not db.execute("SELECT 1 FROM dribl_fixtures WHERE competition=? AND season=? AND fixture_id=?", (competition,season,fixture)).fetchone():
                raise ValueError("Unknown fixture in selected season")
            key = (player,competition,season,fixture,"official")
            previous = db.execute("SELECT payload FROM dribl_personal WHERE player=? AND competition=? AND season=? AND fixture=? AND source=?",key).fetchone()
            stats = json.loads(previous[0]) if previous else {}
            stats.update(appearance=row["played"],start=row["started"],goals=row["goals"],yellow_cards=row["yellow_cards"],red_cards=row["red_cards"])
            db.execute("INSERT INTO dribl_personal VALUES (?,?,?,?,?,?) ON CONFLICT(player,competition,season,fixture,source) DO UPDATE SET payload=excluded.payload",(*key,json.dumps(stats,sort_keys=True)))
        db.execute("INSERT OR IGNORE INTO dribl_retained_sources VALUES (?,?,?,?,?)",(competition,season,"ladder",digest,payload))
        db.commit()
    except BaseException:
        db.rollback()
        raise
    return dict(matches=len(matches),teams=len(standings["rows"]),ladder_digest=digest)
