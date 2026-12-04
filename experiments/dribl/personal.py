"""Isolated personal statistics prototype; no production writes."""
import json

FIELDS = ("appearance", "start", "minutes", "goals", "assists", "yellow_cards", "red_cards")

def initialise(db):
    db.execute("""CREATE TABLE IF NOT EXISTS dribl_personal (
        player TEXT NOT NULL, competition TEXT NOT NULL, season TEXT NOT NULL,
        fixture TEXT NOT NULL, source TEXT NOT NULL, payload TEXT NOT NULL,
        PRIMARY KEY(player, competition, season, fixture, source))""")

def save(db, player, competition, season, fixture, source, stats):
    if source not in ("official", "manual") or not all((player, competition, season, fixture)):
        raise ValueError("Invalid record identity")
    clean = {}
    for field in FIELDS:
        value = stats.get(field)
        if value is None or (source == "official" and field == "assists"):
            continue
        if type(value) is not int or value < 0 or (field in ("appearance","start") and value > 1):
            raise ValueError("Invalid statistic: " + field)
        clean[field] = value
    key = (player, competition, season, fixture, source)
    with db:
        row = db.execute("SELECT payload FROM dribl_personal WHERE player=? AND competition=? AND season=? AND fixture=? AND source=?", key).fetchone()
        previous = json.loads(row[0]) if row else {}
        previous.update(clean)
        db.execute("INSERT INTO dribl_personal VALUES (?,?,?,?,?,?) ON CONFLICT(player,competition,season,fixture,source) DO UPDATE SET payload=excluded.payload", (*key,json.dumps(previous,sort_keys=True)))

def matches(db, player, competition, season):
    grouped = {}
    for fixture, source, payload in db.execute("SELECT fixture,source,payload FROM dribl_personal WHERE player=? AND competition=? AND season=?", (player,competition,season)):
        grouped.setdefault(fixture,{})[source] = json.loads(payload)
    result = []
    for fixture, sources in sorted(grouped.items()):
        official = sources.get("official",{})
        manual = sources.get("manual",{})
        result.append(dict(fixture=fixture, official=official, manual=manual,
            effective={**official,**manual},
            discrepancies={k:dict(official=official[k],manual=manual[k]) for k in official.keys() & manual.keys() if official[k]!=manual[k]}))
    return result

def summary(db, player, competition, season):
    rows = matches(db,player,competition,season)
    result = {}
    for field in FIELDS:
        values = [r["effective"][field] for r in rows if field in r["effective"]]
        result[field] = dict(total=sum(values) if values else None, known_matches=len(values), recorded_matches=len(rows))
    return result
