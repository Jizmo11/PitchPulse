"""Offline storage for explicitly supplied raw archives and ladder snapshots."""
import hashlib
import json

def initialise(db):
    db.execute("""CREATE TABLE IF NOT EXISTS dribl_retained_sources (
        competition TEXT NOT NULL, season TEXT NOT NULL, kind TEXT NOT NULL,
        digest TEXT NOT NULL, payload TEXT NOT NULL,
        PRIMARY KEY (competition, season, kind, digest))""")

def retain(db, competition, season, kind, payload):
    if not all(isinstance(x,str) and x.strip() for x in (competition,season)):
        raise ValueError("Competition and season required")
    if kind == "ladder":
        if not isinstance(payload,list) or not payload or not all(isinstance(x,dict) for x in payload):
            raise ValueError("Nonempty ladder rows required")
        payload = json.dumps(payload,sort_keys=True,allow_nan=False)
    elif kind != "raw" or not isinstance(payload,str) or not payload.strip():
        raise ValueError("Raw text or ladder rows required")
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    with db:
        db.execute("INSERT OR IGNORE INTO dribl_retained_sources VALUES (?,?,?,?,?)",
                   (competition,season,kind,digest,payload))
    return digest
