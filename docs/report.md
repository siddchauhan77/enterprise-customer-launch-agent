# Migration review for 43,448 federal audit submissions

**Audit year 2022 · Independent validation report · Sidd Chauhan**

[Live console](https://enterprise-customer-launch-agent.vercel.app) · [Official FAC documentation](https://www.fac.gov/data/download/migration/) · [Verification instructions](../README.md#reproduce)

## Decision for the implementation lead

**Open 996 cases for follow-up before final review.** Route 586 reports with known issues to the source owner. Ask the migration team for evidence on 410 other reports. A successful transfer alone cannot establish that the target data is accurate.

These are results from public Federal Audit Clearinghouse (FAC) migration records. The case assignments and approval decisions in the console are local exercises. FAC did not supply those decisions.

## Inputs and source checks

The Census Bureau and the General Services Administration (GSA) used different report identifiers. FAC published a crosswalk that connects them. It also published inspection records and a list of invalid audits.

| Original CSV | Rows in file | Rows for audit year 2022 | Evidence |
|---|---:|---:|---|
| [Crosswalk](https://app.fac.gov/dissemination/public-data/gsa/migration/census_gsa_crosswalk.csv) | 276,791 | 43,448 | Census key, GSA report ID and migration status |
| [Inspection](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-inspectionrecord.csv) | 43,038 | 43,038 | Field mappings and transformation rules |
| [Invalid audits](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-invalidauditrecord.csv) | 586 | 586 | Reports with issues and any available field detail |

**Verification result.** A second download matched all three [SHA-256 checksums](fac-2022.sha256). A fresh build reproduced every report, mapping and source profile in the deployed snapshot. JSON object key order can vary. The public extract omits raw field values, tax IDs and entity identifiers.

**Scope limit.** FAC documents one lost submission for 2022, Census ID `247680`. It is outside the crosswalk. All percentages below use the 43,448 reports in the crosswalk. This analysis cannot establish the success rate for the full original population.

## Process

1. [Inspect the files](../scripts/inspect_fac.py). Filter on `audit_year`, since the date in the GSA ID describes a fiscal period.
2. [Match the records](../scripts/build.py). Use the Census key (`dbkey`) for that year. Require the GSA `report_id` to match. Stop on missing keys, duplicate IDs, unmatched evidence or malformed JSON.
3. Count the field entries for each submission. Save the source row IDs and mapping counts in [fac.json](../fac.json).
4. [Check the totals](../core.mjs) in the browser. Classify a report as **FAC flagged** if the invalid file lists it. Otherwise, use **Matched** when an inspection exists and **No inspection** when one is missing.

The files contained no missing or repeated identifiers within scope. All 43,038 inspection rows matched the crosswalk. All 586 invalid rows matched both other files. Inspection coverage was 99.06%.

## Three reports a reviewer can trace

Use the **Data sources** button on the homepage to find the original files. In each CSV, look up the record by its `id` value. These values are identifiers, not spreadsheet line numbers.

| Census ID | GSA report ID | Crosswalk ID | Inspection ID | Invalid ID |
|---|---|---:|---:|---:|
| 247273 | 2022-06-CENSUS-0000247273 | 68157 | 273943 | 202 |
| 196390 | 2022-12-CENSUS-0000196390 | 22 | Absent | Absent |
| 201487 | 2022-06-CENSUS-0000201487 | 68791 | 276539 | 1519 |

**247273 — Check the references.** The crosswalk says `SUCCESS`. The invalid record has 20 entries that map `FINDINGREFNUMS` and `ELECAUDITSID` to `reference_number`. Ask the source owner to trace each reference to the intended finding. The 20 entries do not establish 20 separate errors. [View this case in the console screenshot](fac-247273.png).

**196390 — Request a log.** The inspection export has no matching row. Ask whether the migration process should have produced a log. If it did, request a copy. A missing row does not prove the transfer failed.

**201487 — Request the issue description.** The invalid file lists the report, but the extract has no field detail. Keep the case open until the owner can explain the flag.

## Why the issue counts differ

The invalid file identifies 463 reports in federal awards, 85 in findings, 21 in finding text and 29 in corrective action plan text. These counts sum to 598.

Of the 586 flagged reports, 559 have one area, 18 have two and one has three. Eight have no mapped field detail. Counting by area would repeat 19 reports and omit eight. Use the report ID to assign work. Use the area filter to find the right specialist.

## Outputs and business decisions

| Output | Measured scope | Decision it supports |
|---|---:|---|
| FAC flagged | 586 reports | Ask the source owner for a correction or an explanation. |
| No inspection | 410 reports | Request a log or alternative evidence. |
| Matched | 42,452 reports | Apply the required financial accuracy checks separately. |

The first two groups do not overlap. The review queue contains 996 distinct reports, or 2.29% of the crosswalk. This is the initial review population. The study did not measure actual corrections, labor savings or financial impact.

### What the analyst hands over

The [case workflow](../workflow.mjs) records an owner alias, evidence, a proposed resolution and a reviewer decision. A reviewer must use a different alias. Returning a case requires another submission. Reopening a case preserves its history and restores the outstanding count.

- **Export CSV** gives the next analyst one row per filtered report, including the owner, stage and latest action.
- **Export JSON** preserves the selected case histories, field mappings and source details.
- **Sign-off report** covers all 996 exceptions. Print the summary or save it as a PDF. Download the JSON report for the full queue.

### What the sign-off test proved

In a browser test, one simulated approval left 995 cases outstanding. The report still showed 995 when the screen displayed only the approved case. Reopening that case restored all 996. This prevents a filtered view from hiding pending decisions in the summary.

The demo indicates readiness for final review only when every exception has approval. Browser storage can be edited or cleared. It does not authenticate reviewers. Keep formal approval evidence in the organization’s controlled system.

[Data tests](../tests/core.test.mjs) · [Workflow tests](../tests/workflow.test.mjs) · [Desktop and mobile checks](../scripts/qa.mjs) · [Architecture diagram](https://enterprise-customer-launch-agent.vercel.app/docs/audit)
