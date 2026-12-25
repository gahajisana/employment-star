"""Validate and bootstrap the local D1 jobs catalog from the baseline workbook."""

import argparse
import json
import re
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path
from posixpath import normpath
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile


ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parents[1]
XL = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
COMPANY_COLUMNS = (
    "company_id name industry scale city province logo_file description_en description_id "
    "source_url collected_date collector"
).split()
JOB_COLUMNS = (
    "job_id company_id title_en title_id city province salary_min_idr salary_max_idr degree "
    "experience work_type job_type language_req headcount description_en description_id "
    "requirement_en requirement_id source_url collected_date collector"
).split()
JOB_TYPES = {
    "full time": "fullTime",
    "part time": "partTime",
    "contract": "contract",
    "intern": "internship",
}
WORK_TYPES = {
    "on-site": "onSite", "hybrid": "hybrid", "off-site": "offSite", "remote": "remote"
}
EDUCATION = {
    "high school": "highSchool", "diploma": "generalDiploma", "bachelor": "bachelorSDegree"
}
LANGUAGES = {"indonesian": "id", "english": "en"}
LEVELS = {
    "native": "native", "business": "businessProficiency", "fluent": "fluent",
    "conversational": "conversational", "basic": "basic",
}
MAX_SAFE_INTEGER = (1 << 53) - 1


def workbook_rows(path):
    """Read the two named OOXML sheets, not the workbook's active sheet or row order."""
    with ZipFile(path) as book:
        def xml(name):
            return ET.fromstring(book.read(name))

        workbook = xml("xl/workbook.xml")
        settings = workbook.find(XL + "workbookPr")
        date1904 = settings is not None and settings.get("date1904") in ("1", "true")
        sheets = {s.attrib["name"]: s.attrib[REL + "id"] for s in workbook.findall(f".//{XL}sheet")}
        targets = {r.attrib["Id"]: r.attrib["Target"] for r in xml("xl/_rels/workbook.xml.rels")}

        def plain(item):
            return "".join(t.text or "" for t in item.iter(XL + "t"))

        strings = (
            [plain(s) for s in xml("xl/sharedStrings.xml")]
            if "xl/sharedStrings.xml" in book.namelist()
            else []
        )

        def read_sheet(name, columns):
            if name not in sheets:
                raise ValueError(f"Missing worksheet {name}")
            target = targets[sheets[name]]
            sheet_path = target[1:] if target.startswith("/") else normpath(f"xl/{target}")
            headers = None
            rows = []
            for row in xml(sheet_path).findall(f".//{XL}sheetData/{XL}row"):
                row_number = row.get("r", "?")
                cells = {}
                for cell in row.findall(XL + "c"):
                    column = re.match(r"[A-Z]+", cell.get("r", ""))
                    if column is None or cell.find(XL + "f") is not None or cell.get("t") == "e":
                        raise ValueError(f"{name}:{row_number}: expected literal worksheet values")
                    value = cell.findtext(XL + "v") or ""
                    if cell.get("t") == "s":
                        if not re.fullmatch(r"[0-9]+", value) or int(value) >= len(strings):
                            raise ValueError(f"{name}:{row_number}: invalid shared string reference")
                        value = strings[int(value)]
                    elif cell.get("t") == "inlineStr":
                        value = plain(cell)
                    cells[column[0]] = value.strip()
                if not any(cells.values()):
                    continue
                if headers is None:
                    headers = {heading: col for col, heading in cells.items() if heading}
                    if len(headers) != sum(bool(heading) for heading in cells.values()):
                        raise ValueError(f"{name} has duplicate column names")
                    missing = set(columns) - headers.keys()
                    if missing:
                        raise ValueError(f"{name} is missing columns: {', '.join(sorted(missing))}")
                    continue
                rows.append((row_number, {k: cells.get(headers[k], "") for k in columns}))
            if not rows:
                raise ValueError(f"No data in worksheet {name}")
            return rows

        return (
            read_sheet("companies_templates", COMPANY_COLUMNS),
            read_sheet("jobs_templates", JOB_COLUMNS),
            date1904,
        )


def date_value(value, date1904):
    if re.fullmatch(r"[0-9]+", value):
        serial = int(value)
        if date1904:
            base = date(1904, 1, 1)
        elif serial == 60:
            raise ValueError("invalid Excel date (1900 leap-day placeholder)")
        else:
            base = date(1899, 12, 31 if serial < 60 else 30)
        return (base + timedelta(days=serial)).isoformat()
    return date.fromisoformat(value).isoformat()


def amount(value, field):
    if not value:
        return None
    if not re.fullmatch(r"[0-9]+", value) or int(value) > MAX_SAFE_INTEGER:
        raise ValueError(f"{field} must be a nonnegative integer")
    return int(value)


def required(row, field, limit=None):
    value = row[field]
    if not value or (limit is not None and len(value) > limit):
        raise ValueError(f"invalid or missing {field}")
    return value


def provenance(row, date1904):
    url = urlsplit(row["source_url"])
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        raise ValueError("source_url must be an HTTPS URL without credentials")
    return {
        "source_url": row["source_url"],
        "collected_on": date_value(row["collected_date"], date1904),
        "collector": required(row, "collector"),
    }


def enum(values, raw, column):
    value = values.get(raw.casefold())
    if value is None:
        raise ValueError(f"unknown {column} value: {raw!r}")
    return value


def experience(raw):
    if not raw:
        return None, None
    if raw.casefold() == "fresh graduate":
        return 0, 0
    match = re.fullmatch(r"([0-9]+)(?:\s*[-–]\s*([0-9]+))?\s+years?", raw, re.IGNORECASE)
    if match is None:
        raise ValueError(f"invalid experience: {raw!r}")
    minimum, maximum = int(match[1]), int(match[2] or match[1])
    if maximum > MAX_SAFE_INTEGER:
        raise ValueError("experience is out of range")
    if maximum < minimum:
        raise ValueError("experience maximum is below the minimum")
    return minimum, maximum


def language_requirements(raw):
    result = {}
    for item in raw.split(",") if raw else []:
        match = re.fullmatch(r"([A-Za-z]+)(?:\s*\(([A-Za-z]+)\))?", item.strip())
        if match is None:
            raise ValueError(f"invalid language requirement: {item!r}")
        language = enum(LANGUAGES, match[1], "language")
        if language in result:
            raise ValueError(f"duplicate language requirement: {item!r}")
        result[language] = enum(LEVELS, match[2], "proficiency") if match[2] else None
    return [{"language": lang, "level": level} for lang, level in result.items()]


def catalog(path, logos):
    company_rows, job_rows, date1904 = workbook_rows(path)
    companies, jobs, missing_logos, errors = {}, {}, [], []
    for number, row in company_rows:
        try:
            company_id = row["company_id"]
            if not re.fullmatch(r"CMP-[0-9]+", company_id) or company_id in companies:
                raise ValueError(f"invalid or duplicate company_id: {company_id!r}")
            filename = row["logo_file"]
            if filename and not re.fullmatch(r"[A-Za-z0-9_-]+\.png", filename):
                raise ValueError(f"logo_file must be a PNG filename: {filename!r}")
            logo_key = (
                f"company-logos/{filename}"
                if filename and (logos / filename).is_file()
                else None
            )
            if filename and logo_key is None:
                missing_logos.append(filename)
            companies[company_id] = {
                "id": company_id,
                "name": required(row, "name"),
                "industry": required(row, "industry", 150),
                "size": row["scale"] or None,
                "city": required(row, "city", 150),
                "province": required(row, "province", 150),
                "logo_key": logo_key,
                "description_en": row["description_en"] or None,
                "description_id": row["description_id"] or None,
                **provenance(row, date1904),
            }
        except (ValueError, OverflowError) as exc:
            errors.append(f"companies_templates:{number}: {exc}")

    for number, row in job_rows:
        try:
            job_id = row["job_id"]
            if not re.fullmatch(r"JOB-[0-9]{1,96}", job_id) or job_id in jobs:
                raise ValueError(f"invalid or duplicate job_id: {job_id!r}")
            if row["company_id"] not in companies:
                raise ValueError(f"unknown company_id: {row['company_id']!r}")
            minimum = amount(row["salary_min_idr"], "salary_min_idr") or None
            maximum = amount(row["salary_max_idr"], "salary_max_idr") or None
            if minimum is not None and maximum is not None and minimum > maximum:
                raise ValueError("salary maximum is below the minimum")
            min_years, max_years = experience(row["experience"])
            degrees = dict.fromkeys(
                enum(EDUCATION, item.strip(), "degree")
                for item in row["degree"].split("/")
                if item.strip()
            )
            jobs[job_id] = {
                "id": job_id,
                "company_id": row["company_id"],
                "title_id": required(row, "title_id", 100),
                "title_en": required(row, "title_en", 100) if row["title_en"] else None,
                "responsibilities_id": required(row, "description_id"),
                "responsibilities_en": row["description_en"] or None,
                "requirements_id": required(row, "requirement_id"),
                "requirements_en": row["requirement_en"] or None,
                "city": required(row, "city", 150),
                "province": required(row, "province", 150),
                # The workbook headings describe the opposite concepts.
                "job_type": enum(JOB_TYPES, row["work_type"], "work_type"),
                "work_type": enum(WORK_TYPES, row["job_type"], "job_type"),
                "education_levels": list(degrees),
                "language_requirements": language_requirements(row["language_req"]),
                "experience_min_years": min_years,
                "experience_max_years": max_years,
                "headcount": amount(row["headcount"], "headcount"),
                "salary_min_idr": minimum,
                "salary_max_idr": maximum,
                # The workbook has no salary period, posting date, address, or status.
                **provenance(row, date1904),
            }
        except (ValueError, OverflowError) as exc:
            errors.append(f"jobs_templates:{number}: {exc}")

    if errors:
        raise ValueError("\n".join(errors))
    return companies, jobs, missing_logos


def sql_value(value):
    if value is None:
        return "NULL"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, list):
        value = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if "\0" in value:
        raise ValueError("unexpected NUL in workbook data")
    return "'" + value.replace("'", "''") + "'"


def seed_sql(companies, jobs):
    statements = []
    for table, records in (("companies", companies), ("jobs", jobs)):
        for record in records.values():
            cols = ", ".join(record)
            values = ", ".join(sql_value(value) for value in record.values())
            statements.append(
                f"INSERT INTO {table} ({cols}) VALUES ({values}) ON CONFLICT (id) DO NOTHING;"
            )
    return "\n".join(statements) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--dry-run", action="store_true", help="validate without writing to D1")
    args = parser.parse_args()
    try:
        companies, jobs, missing = catalog(args.workbook, ROOT / "public/company-logos")
        sql = seed_sql(companies, jobs)
        for name in missing:
            print(f"Missing logo (will use initials): {name}", file=sys.stderr)
        logo_count = sum(c["logo_key"] is not None for c in companies.values())
        print(
            f"Validated {len(companies)} companies, {len(jobs)} jobs, and {logo_count} logo matches.",
            flush=True,
        )
        if args.dry_run:
            return 0
        tmp = Path("/tmp/opencode")
        with TemporaryDirectory(prefix="jobs-seed-", dir=tmp if tmp.is_dir() else None) as directory:
            path = Path(directory) / "catalog.sql"
            path.write_text(sql, encoding="utf-8")
            result = subprocess.run(
                [
                    "wrangler", "d1", "execute", "DB", "--local",
                    "--persist-to", str(REPO_ROOT / ".wrangler/state"),
                    "--config", str(REPO_ROOT / "packages/db/wrangler.jsonc"),
                    f"--file={path}",
                ],
                cwd=REPO_ROOT,
                capture_output=True,
                text=True,
            )
            if result.returncode:
                print(result.stderr or result.stdout, file=sys.stderr)
                result.check_returncode()
        print("Local D1 catalog seeded. Existing IDs were left unchanged.")
        return 0
    except (BadZipFile, ET.ParseError, KeyError, IndexError, OSError, ValueError, subprocess.CalledProcessError) as exc:
        print(f"Job seed failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
