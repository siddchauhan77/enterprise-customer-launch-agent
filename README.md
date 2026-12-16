# Audit Migration & Validation Console

[Open the console](https://enterprise-customer-launch-agent.vercel.app) · [Watch the 42-second demo](https://enterprise-customer-launch-agent.vercel.app/assets/audit-demo.mp4) · [Validation report](docs/report.md) · [Project story](docs/blog.md) · [Interactive architecture](https://enterprise-customer-launch-agent.vercel.app/docs/audit)

**Which reports should an analyst check before sign-off?** The Federal Audit Clearinghouse (FAC) recorded 43,448 successful transfers for audit year 2022. FAC also flagged 586 of those reports. Another 410 have no matching inspection record.

The console turns those findings into **996 cases for follow-up**. An analyst can assign a case, record evidence and track a review decision.

## See the real data

The reports come from [three public FAC files](https://www.fac.gov/data/download/migration/). The console uses real report IDs and field mappings. **Only the review workflow is a simulation.** You supply the aliases, notes and decisions in your browser.

Search for Census ID **247273**. The same GSA report ID, `2022-06-CENSUS-0000247273`, appears in all three files. Check the `id` column in each CSV.

| Government source | Record ID | What it tells you |
|---|---:|---|
| [Submission crosswalk](https://app.fac.gov/dissemination/public-data/gsa/migration/census_gsa_crosswalk.csv) | 68157 | The transfer status is `SUCCESS`. |
| [2022 inspection records](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-inspectionrecord.csv) | 273943 | FAC recorded how it processed the fields. |
| [2022 invalid audits](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-invalidauditrecord.csv) | 202 | The file contains 20 entries for finding references on this one report. |

![Console search for 247273 showing all three FAC record IDs, the open case and the 20 finding reference entries](docs/fac-247273.png)

[Verify the source files](#reproduce) · [View the full-size screenshot](docs/fac-247273.png) · [Read the data contract](DATA_CONTRACT.md)

## How the results guide a decision

| Step | What happens |
|---|---|
| Inputs | The crosswalk links old Census IDs to new GSA IDs. The other files provide inspection evidence and known issues. |
| Process | Python checks both IDs and groups evidence by report. The browser verifies the totals and sorts the reports into three groups. |
| Outputs | The console shows 586 FAC flags, 410 missing inspections and 42,452 matches without a flag. |
| Business use | Ask the source owner to check flagged fields. Ask the migration team for missing logs. Use the full queue to decide whether final review can start. |

The two exception groups account for **2.29% of the crosswalk**. This measures review scope. The project did not measure time savings, costs or customer outcomes.

## Try one case

1. Search for `247273`. Compare **Flagged fields** with **How the fields map**.
2. Enter an owner alias and a question. Select **Assign**.
3. Record the evidence and proposed resolution. Select **Request approval**.
4. Enter a different reviewer alias and a reason. Choose **Approve** or **Return for changes**. **Reopen** preserves the earlier decision.
5. Filter by stage. **Export CSV** gives you spreadsheet rows. **Export JSON** includes case histories. Both include all pages of the filtered results.
6. Open **Sign-off report**. It counts all 996 cases, even with a filter active. Save the summary as a PDF or download the full JSON report.

**Mark reviewed** is a bookmark. It cannot close a case. The demo checks that the aliases differ, but it cannot verify identities. It stores decisions in this browser only. Use public information. This independent project has no connection to a live FAC or Fieldguide account.

## Architecture

Open **How to review a transfer** on the homepage. Select the diagram to explore the code in Archify.

[![Python checks the FAC files. The browser loads the snapshot, manages local cases and exports review files.](docs/audit.svg)](https://enterprise-customer-launch-agent.vercel.app/docs/audit)

[Editable diagram](docs/audit.archify.json) · [Illustrated example](docs/audit-map.pdf)

## Reproduce

Use Python 3.11+, Node.js 22.12+ and a shell with `sha256sum`. Run these commands from the repository root. They download the original CSVs and build a new snapshot in a temporary directory. The published file stays intact.

```sh
set -e
root="$PWD"
work=$(mktemp -d)
python3 scripts/inspect_fac.py "$work"
(
  cd "$work"
  sha256sum -c "$root/docs/fac-2022.sha256"
  python3 "$root/scripts/build.py" "$work"
  python3 - "$root/fac.json" <<'PY'
import json, sys
from pathlib import Path
if json.loads(Path("fac.json").read_bytes()) != json.loads(Path(sys.argv[1]).read_bytes()):
    raise SystemExit("Snapshot mismatch")
print("All reports, mappings and source profiles match.")
PY
)
npm test
```

The [checksums](docs/fac-2022.sha256) identify the exact source files. If FAC revises a download, investigate any difference before you update the snapshot. The comparison ignores JSON object key order.

Run `npm run serve` to serve the existing snapshot on port 8808. For browser checks, install Playwright and Chromium. Run `npm run qa` in another terminal. Set `CHROMIUM_PATH` for a system browser or `BASE_URL` for another deployment.
