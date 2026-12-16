"""Build public metadata only. Run from project root after inspect_fac.py."""
import csv
import json
import sys
from collections import Counter
from pathlib import Path
from inspect_fac import rows, FILES, inspect

csv.field_size_limit(sys.maxsize)
folder = Path(sys.argv[1])
manifest = {}
records = {}
catalog = {}


def entries(value):
    if isinstance(value, list):
        for item in value:
            yield from entries(item)
    elif isinstance(value, dict):
        if value:
            yield value
    elif value is not None:
        raise ValueError("Unexpected evidence shape")


for kind in ('crosswalk', 'inspection', 'invalid'):
    path = folder / FILES[kind]
    info, pairs = inspect(path, kind)
    manifest[kind] = info
    if info['rows_missing_key_or_report'] or info['repeated_dbkeys'] or info['repeated_report_ids'] or info['malformed_json_cells']:
        raise ValueError(f"Invalid source keys or evidence: {kind}")
    for row in rows(path):
        if row['audit_year'] != '2022':
            continue
        key = row['dbkey'], row['report_id']
        if kind == 'crosswalk':
            if row['migration_status'] != 'SUCCESS':
                raise ValueError('Unexpected migration status')
            records[key] = [*key, row['id'], None, None]
            continue
        if key not in records:
            raise ValueError('Unmatched identifier pair')
        counts = Counter()
        for table, cell in list(row.items())[5:]:
            if not cell:
                continue
            for item in entries(json.loads(cell)):
                cols = ', '.join(c['column'] for c in item['census_data'])
                target = item['gsa_fac_data']['field']
                rules = item.get('transformation_functions', [])
                desc = (table, cols, target, ', '.join(rules) if isinstance(rules,list) else rules)
                counts[catalog.setdefault(desc,len(catalog))] += 1
        records[key][3 if kind == 'inspection' else 4] = [row['id'],dict(counts)]
    print(kind,len(pairs),len(catalog),flush=True)

data = dict(manifest=manifest, mappings=list(catalog), audits=list(records.values()))
Path('fac.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
