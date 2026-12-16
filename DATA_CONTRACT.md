# FAC 2022 snapshot

The [source index](https://www.fac.gov/data/download/migration/) links three CSVs. The crosswalk spans years. Filter audit_year as text, never by the fiscal date prefix of report_id. Join by audit year and DBKEY and require matching report_id. In-scope duplicate DBKEYs, repeated report IDs, absent identifiers, unmatched metadata, malformed JSON and unexpected migration statuses stop the build.

- manifest contains per-file URL, SHA-256 of original bytes, size, headers, year counts and profile checks. Nonempty JSON counts refer to rows, not nested entries.
- audits stores [dbkey, report_id, crosswalk row ID, inspection evidence, invalid evidence]. Identifiers are strings. Null means no corresponding row.
- Evidence stores [source row ID, mapping counts]. Counts are occurrences of nested evidence objects keyed by zero-based index into mappings. A mapping stores [table, Census columns, GSA field, transformation functions]. Repeated entries are not necessarily independent errors or changed values.
- The JSON review export expands each filtered submission into named fields, retains the mapping dictionary and global manifest, and adds local review state. A mark does not resolve an underlying issue.

Raw field values, tax IDs and UEIs stay out of the published extract. Field names and identifiers are retained for traceability. A match does not verify dollar amounts or audit conclusions.

## Local exception workflow

Only FAC flags and absent inspections enter the queue. Browser storage keys include the three source hashes and report ID. Each action records the owner or reviewer alias, note, browser UTC time and resulting stage. Changing source hashes starts a fresh queue. Names are self-entered, and the history is neither shared nor tamper-proof. Keep sensitive material out of notes.

Filtered CSV provides one row per report with the latest evidence and decision context. The JSON selection includes all events. The sign-off JSON always contains the complete queue, including open cases, and the source manifest. Local case decisions never overwrite FAC classifications.
