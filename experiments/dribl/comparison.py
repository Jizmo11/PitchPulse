"""Derived season comparisons, scoped to a single player."""
from personal import matches, summary

def rate(rows, numerator, denominator, scale=1):
    eligible = [r["effective"] for r in rows if numerator in r["effective"] and denominator in r["effective"] and r["effective"][denominator] > 0]
    base = sum(r[denominator] for r in eligible)
    return dict(value=round(scale*sum(r[numerator] for r in eligible)/base, 2) if base else None,
                matched_records=len(eligible), recorded_matches=len(rows))

def seasons(db, player):
    keys = db.execute("SELECT DISTINCT season,competition FROM dribl_personal WHERE player=? ORDER BY season,competition", (player,)).fetchall()
    result = []
    for season, competition in keys:
        rows = matches(db,player,competition,season)
        result.append(dict(season=season,competition=competition,
            totals=summary(db,player,competition,season),
            goals_per_game=rate(rows,"goals","appearance"),
            assists_per_game=rate(rows,"assists","appearance"),
            starting_percentage=rate(rows,"start","appearance",100),
            goals_per_90=rate(rows,"goals","minutes",90),
            discrepancy_matches=sum(bool(r["discrepancies"]) for r in rows)))
    return result
