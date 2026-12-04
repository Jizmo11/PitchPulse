"""Offline Excel export; requires openpyxl."""
from io import BytesIO
from openpyxl import Workbook
from storage import list_fixtures
from personal import matches, summary

def export_excel(db, player, competition, season):
    wb=Workbook()
    def append(ws, values):
        ws.append(values)
        for cell in ws[ws.max_row]:
            if isinstance(cell.value,str):
                cell.data_type="s"
    ws=wb.active
    ws.title="Season summary"
    append(ws,["Season",season,"Competition",competition])
    append(ws,["Metric","Total","Known matches","Recorded matches"])
    for key,value in summary(db,player,competition,season).items():
        append(ws,[key,value["total"],value["known_matches"],value["recorded_matches"]])
    ws=wb.create_sheet("Fixtures")
    append(ws,["Fixture ID","Date","Home","Away","Home score","Away score"])
    for f in list_fixtures(db,competition,season):
        score=f.get("score") or [None,None]
        append(ws,[f["fixture_id"],f["date"],f["home"],f["away"],*score])
    ws=wb.create_sheet("Personal matches")
    from personal import FIELDS
    append(ws,["Fixture ID",*FIELDS,"Discrepancies"])
    for r in matches(db,player,competition,season):
        append(ws,[r["fixture"],*[r["effective"].get(k) for k in FIELDS],", ".join(sorted(r["discrepancies"]))])
    for ws in wb:
        ws.freeze_panes="A2"
        for column in ws.columns:
            ws.column_dimensions[column[0].column_letter].width=min(45,max(14,max(len(str(c.value or "")) for c in column)+2))
    out=BytesIO()
    wb.save(out)
    return out.getvalue()
