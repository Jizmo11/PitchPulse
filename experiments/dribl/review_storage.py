"""Experimental SQLite persistence for protected manual review decisions."""
import json
from manual_review import decide

def initialise(db):
    db.execute("""CREATE TABLE IF NOT EXISTS dribl_review_decisions (
        activity_id INTEGER PRIMARY KEY, payload TEXT NOT NULL)""")

def load(db):
    return {aid:json.loads(payload) for aid,payload in db.execute("SELECT activity_id,payload FROM dribl_review_decisions")}

def save(db, activity, **kwargs):
    if db.in_transaction:
        raise ValueError("Review save requires its own transaction")
    db.execute("BEGIN IMMEDIATE")
    try:
        before=load(db)
        after=decide(before,activity,**kwargs)
        aid=activity["activity_id"]
        if aid not in after:
            db.execute("DELETE FROM dribl_review_decisions WHERE activity_id=?",(aid,))
        else:
            db.execute("INSERT INTO dribl_review_decisions VALUES (?,?) ON CONFLICT(activity_id) DO UPDATE SET payload=excluded.payload",(aid,json.dumps(after[aid],sort_keys=True)))
        db.commit()
    except Exception:
        db.rollback()
        raise
    return after.get(aid)

def apply_overrides(activities, decisions):
    """Protect confirmed activities during subsequent preview runs."""
    return [dict(a,manual=True) if a.get("activity_id") in decisions else dict(a) for a in activities]
