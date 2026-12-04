import sqlite3
import unittest
from io import BytesIO
from openpyxl import load_workbook
from storage import initialise as init_fixtures, import_fixtures
from personal import initialise as init_personal, save
from export_excel import export_excel

class ExcelTests(unittest.TestCase):
    def test_export(self):
        db=sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        init_fixtures(db)
        init_personal(db)
        import_fixtures(db,"c","2027",[dict(fixture_id="f",date="2027-04-01",home="=1+1",away="B")])
        save(db,"p","c","2027","f","manual",{"goals":2})
        save(db,"other","c","2027","f","manual",{"goals":9})
        wb=load_workbook(BytesIO(export_excel(db,"p","c","2027")))
        self.assertEqual(wb.sheetnames,["Season summary","Fixtures","Personal matches"])
        self.assertEqual(wb["Fixtures"]["C2"].data_type,"s")
        self.assertEqual(wb["Personal matches"]["E2"].value,2)
        self.assertEqual(wb["Personal matches"].max_row,2)
