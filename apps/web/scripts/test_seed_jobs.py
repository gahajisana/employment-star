import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from seed_jobs import COMPANY_COLUMNS, JOB_COLUMNS, REL, ROOT, XL, catalog, seed_sql


def worksheet(columns, records):
    sheet = ET.Element(XL + "worksheet")
    data = ET.SubElement(sheet, XL + "sheetData")
    for number, record in enumerate([dict(zip(columns, columns)), *records], start=1):
        row = ET.SubElement(data, XL + "row", r=str(number))
        for index, key in enumerate(columns):
            if key not in record:
                continue
            cell = ET.SubElement(row, XL + "c", r=f"{chr(65 + index)}{number}")
            value = record[key]
            if isinstance(value, int):
                ET.SubElement(cell, XL + "v").text = str(value)
            elif isinstance(value, tuple):
                cell.set("t", "s")
                ET.SubElement(cell, XL + "v").text = str(value[0])
            else:
                cell.set("t", "inlineStr")
                ET.SubElement(ET.SubElement(cell, XL + "is"), XL + "t").text = value
    return ET.tostring(sheet)


class SeedJobsTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.input = self.root / "baseline.xlsx"
        self.company = {
            "company_id": "CMP-001",
            "name": (0,),  # Shared string rather than an inline cell.
            "industry": "Teknologi",
            "city": "Jakarta Pusat",
            "province": "DKI Jakarta",
            "logo_file": "cmp_example.png",
            "collected_date": 45658,
            "collector": "Test collector",
            "source_url": "https://company.example/catalog",
        }
        self.job = {
            "job_id": "JOB-001",
            "company_id": "CMP-001",
            "title_id": "Analis Data",
            "title_en": "Data Analyst",
            "city": "Yogyakarta",
            "province": "DI Yogyakarta",
            "salary_min_idr": 8000000,
            "degree": "Diploma / Bachelor",
            "experience": "1–3 years",
            "work_type": "full time",
            "job_type": "off-site",
            "language_req": "Indonesian (Native), English (Business)",
            "description_id": "Siapkan laporan;\nperiksa data.",
            "requirement_id": "Menguasai SQL.",
            "collected_date": 45658,
            "collector": "Test collector",
            "source_url": "https://company.example/catalog",
        }

    def workbook(self, *jobs, company=None):
        workbook = ET.Element(XL + "workbook")
        sheets = ET.SubElement(workbook, XL + "sheets")
        ET.SubElement(sheets, XL + "sheet", {"name": "jobs_templates", REL + "id": "jobs"})
        ET.SubElement(sheets, XL + "sheet", {"name": "companies_templates", REL + "id": "companies"})
        relationships = """<Relationships>
            <Relationship Id="jobs" Target="/xl/worksheets/jobs.xml"/>
            <Relationship Id="companies" Target="worksheets/companies.xml"/>
        </Relationships>"""
        with ZipFile(self.input, "w") as output:
            output.writestr("xl/workbook.xml", ET.tostring(workbook))
            output.writestr("xl/_rels/workbook.xml.rels", relationships)
            output.writestr("xl/sharedStrings.xml", f'<sst xmlns="{XL[1:-1]}"><si><t>PT Dato\'s</t></si></sst>')
            output.writestr("xl/worksheets/jobs.xml", worksheet(JOB_COLUMNS, jobs))
            output.writestr("xl/worksheets/companies.xml", worksheet(COMPANY_COLUMNS, [company or self.company]))

    def test_normalizes_workbook_and_preserves_existing_edits(self):
        logos = ROOT / "public/company-logos"
        self.company["logo_file"] = "cmp_004_bni.png"
        self.workbook(self.job, {**self.job, "job_id": "JOB-002", "salary_min_idr": 0})
        companies, jobs, missing = catalog(self.input, logos)
        self.assertEqual(missing, [])
        statements = seed_sql(companies, jobs)

        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        db.executescript("PRAGMA foreign_keys = ON;")
        db.executescript((ROOT.parents[1] / "packages/db/migrations/0002_jobs_catalog.sql").read_text())
        db.executescript(statements)
        company = db.execute("SELECT * FROM companies").fetchone()
        self.assertEqual(company["name"], "PT Dato's")
        self.assertEqual(company["logo_key"], "company-logos/cmp_004_bni.png")
        row = db.execute("SELECT * FROM jobs WHERE id = 'JOB-001'").fetchone()
        self.assertEqual(row["title_en"], "Data Analyst")
        self.assertEqual(row["responsibilities_id"], self.job["description_id"])
        self.assertEqual((row["job_type"], row["work_type"]), ("fullTime", "offSite"))
        self.assertEqual((row["experience_min_years"], row["experience_max_years"]), (1, 3))
        self.assertEqual(json.loads(row["education_levels"]), ["generalDiploma", "bachelorSDegree"])
        self.assertEqual(json.loads(row["language_requirements"]), [
            {"language": "id", "level": "native"}, {"language": "en", "level": "businessProficiency"}
        ])
        self.assertEqual((row["salary_min_idr"], row["salary_max_idr"], row["salary_period"]), (8000000, None, None))
        self.assertEqual(row["collected_on"], "2025-01-01")
        for field in ("posted_at", "status", "work_address"):
            self.assertIsNone(row[field])
        self.assertIsNone(db.execute("SELECT salary_min_idr FROM jobs WHERE id = 'JOB-002'").fetchone()[0])

        db.execute("UPDATE companies SET logo_key = NULL")
        db.execute("UPDATE jobs SET title_id = 'Edited' WHERE id = 'JOB-001'")
        db.executescript(statements)
        self.assertIsNone(db.execute("SELECT logo_key FROM companies").fetchone()[0])
        self.assertEqual(db.execute("SELECT title_id FROM jobs WHERE id = 'JOB-001'").fetchone()[0], "Edited")
        self.assertEqual(db.execute("SELECT count(*) FROM jobs").fetchone()[0], 2)

    def test_missing_logo_results_in_a_null_key(self):
        self.workbook(self.job)
        companies, _, missing = catalog(self.input, self.root)
        self.assertEqual(missing, ["cmp_example.png"])
        self.assertIsNone(companies["CMP-001"]["logo_key"])

    def test_rejects_duplicates_orphans_and_invalid_salary_bounds(self):
        self.workbook(
            self.job,
            self.job,
            {**self.job, "job_id": "JOB-002", "company_id": "CMP-002"},
            {**self.job, "job_id": "JOB-003", "salary_max_idr": 1000000},
        )
        with self.assertRaises(ValueError) as result:
            catalog(self.input, self.root)
        for message in ("duplicate job_id", "unknown company_id", "salary maximum is below the minimum"):
            self.assertIn(message, str(result.exception))
