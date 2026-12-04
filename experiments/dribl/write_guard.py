"""Offline write reservation for future cleanup; no deletion."""
from contextlib import contextmanager
from competition_backup import verify_competition

@contextmanager
def write_reservation(db):
    if db.in_transaction:
        raise ValueError("Write reservation requires an idle connection")
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
        if not db.in_transaction:
            raise RuntimeError("Reservation was released prematurely")
        db.commit()
    except BaseException:
        db.rollback()
        raise

def verify_reserved(db, archive, competition):
    """Verify under a SQLite writer reservation; result is not a deletion token."""
    with write_reservation(db):
        result = verify_competition(db, archive, competition)
    return result
