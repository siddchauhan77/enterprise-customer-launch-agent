"""Fetch and inspect the three FAC migration exports outside the public site.

Source index: https://www.fac.gov/data/download/migration/
Run: python3 scripts/inspect_fac.py /tmp/fac-2022
Supply --offline to inspect an existing directory of original CSVs.
"""
import argparse
import csv
import hashlib
import json
import sys
import tempfile
from collections import Counter
from pathlib import Path
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, build_opener
from urllib.parse import urlsplit

BASE = "https://app.fac.gov/dissemination/public-data/gsa/migration/"
FILES = {
    "invalid": "2022-invalidauditrecord.csv",
    "crosswalk": "census_gsa_crosswalk.csv",
    "inspection": "2022-inspectionrecord.csv",
}
KEYS = {"audit_year", "dbkey", "report_id"}


class SecureRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        dest = urlsplit(newurl)
        if dest.scheme != "https":
            raise ValueError("Non-HTTPS FAC redirect")
        print("Download host:", dest.hostname, file=sys.stderr)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source, strict=True)
        if not KEYS.issubset(reader.fieldnames or []):
            raise ValueError(f"{path.name}: missing required audit identifiers")
        if len(set(reader.fieldnames)) != len(reader.fieldnames):
            raise ValueError(f"{path.name}: duplicate headers")
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f"{path.name}: malformed row near line {reader.line_num}")
            yield row


def fetch(path):
    opener = build_opener(SecureRedirect())
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        tmp = Path(out.name)
    try:
        with opener.open(BASE + path.name, timeout=120) as response, tmp.open("wb") as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
            length = response.headers.get("Content-Length")
            if length and out.tell() != int(length):
                raise ValueError(f"{path.name}: incomplete download")
        if not next(rows(tmp), None):
            raise ValueError(f"{path.name}: empty export")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def profile_fields(row, filled, bad_json):
    for name in row.keys() - KEYS - {"id", "run_datetime"}:
        if not row[name].strip():
            continue
        try:
            value = json.loads(row[name])
        except json.JSONDecodeError:
            bad_json[name] += 1
        else:
            if value:
                filled[name] += 1


def inspect(path, kind):
    keys, ids, pairs, years = Counter(), Counter(), Counter(), Counter()
    filled, statuses, bad_json = Counter(), Counter(), Counter()
    missing = 0
    columns = []
    for row in rows(path):
        if not columns:
            columns = list(row)
        year = row["audit_year"].strip()
        years[year] += 1
        if year != "2022":
            continue
        key, rid = row["dbkey"].strip(), row["report_id"].strip()
        if key:
            keys[key] += 1
        if rid:
            ids[rid] += 1
        if key and rid:
            pairs[key, rid] += 1
        else:
            missing += 1
        if kind == "crosswalk":
            statuses[row["migration_status"]] += 1
        else:
            profile_fields(row, filled, bad_json)
    if not years["2022"]:
        raise ValueError(f"{path.name}: no audit-year 2022 rows")
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    return {
        "source": BASE + path.name, "sha256": digest, "bytes": path.stat().st_size,
        "columns": columns, "rows_by_year": years, "rows_missing_key_or_report": missing,
        "unique_dbkeys": len(keys), "unique_report_ids": len(ids),
        "repeated_dbkeys": sum(n > 1 for n in keys.values()),
        "repeated_report_ids": sum(n > 1 for n in ids.values()),
        "distinct_complete_pairs": len(pairs), "statuses": statuses,
        "rows_with_nonempty_json": filled, "malformed_json_cells": bad_json,
    }, set(pairs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    folder = args.folder.resolve()
    if folder.is_relative_to(Path(__file__).resolve().parents[1]):
        parser.error("Keep original files outside the public site")
    folder.mkdir(parents=True, exist_ok=True)
    csv.field_size_limit(sys.maxsize)
    results, pairs = {}, {}
    for name, filename in FILES.items():
        path = folder / filename
        if not args.offline and not path.exists():
            fetch(path)
        results[name], pairs[name] = inspect(path, name)
    cross = pairs["crosswalk"]
    results["2022_pair_checks"] = {
        "invalid_in_crosswalk": len(pairs["invalid"] & cross),
        "invalid_outside_crosswalk": len(pairs["invalid"] - cross),
        "inspection_outside_crosswalk": len(pairs["inspection"] - cross),
        "crosswalk_without_inspection": len(cross - pairs["inspection"]),
        "invalid_with_inspection": len(pairs["inspection"] & pairs["invalid"]),
    }
    print(json.dumps(results, indent=2, sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except URLError as exc:
        sys.exit(f"FAC download failed: {exc.reason}")
