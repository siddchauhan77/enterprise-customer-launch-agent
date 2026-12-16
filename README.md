# Audit Migration & Validation Console

[Try the console](https://enterprise-customer-launch-agent.vercel.app) · [Read the validation report](docs/report.md) · [Read the blog post](docs/blog.md) · [Data contract](DATA_CONTRACT.md)

**Would you sign off on a migration if every row said `SUCCESS`?**

Search for **247273** in the console. The government recorded a successful transfer. It also listed the same submission in its invalid audit file, with 20 entries related to finding reference numbers. A reviewer needs both pieces of information to decide what to check next.

I built this console to investigate that question across the Federal Audit Clearinghouse’s 2022 migration records. It compares three [public files](https://www.fac.gov/data/download/migration/) and shows the evidence behind each result.

## From 43,448 transfers to a review list

| What the console found | Submissions | What an implementation analyst can do |
|---|---:|---|
| FAC listed the submission as invalid | 586 | Compare the flagged fields with the original filing |
| No matching inspection row | 410 | Ask for the log or an explanation of its absence |
| Inspection present with no invalid row | 42,452 | Continue with any required accuracy checks |

The first two groups give an analyst **996 submissions for follow-up (2.29%)**. The report explains [why adding up the issue areas gives a misleading count](docs/report.md#why-the-issue-counts-differ).

## Follow an exception through review

The homepage opens with an Archify diagram and a three-step guide. Select the diagram to explore its components in a new tab, or collapse **How the audit review works** to go straight to the filters.

1. Search for `247273`. Compare **Flagged fields** with **Inspection mappings**. Look for the old column names and their destination field.
2. Search for `196390`. What evidence would you request here? The missing inspection calls for a different question.
3. Enter a demo owner alias and an investigation question, then choose **Assign**. Record evidence and a proposed resolution before requesting approval. Use public details only.
4. Enter a different reviewer alias and a reason. **Return for changes** sends the case back to the owner. **Approve** closes the demo case. **Reopen** retains the earlier decision and puts the case back in the queue.
5. Filter by stage to see who owns the next step. **CSV** exports spreadsheet rows for the selection. **Review JSON** includes its full case histories. Both include all matching pages.
6. Open **Sign-off report**. The report always covers all 996 exceptions. It stays blocked until every case is approved, then indicates readiness for a separate final review. Print a PDF summary or download the full JSON record.

Marking an item reviewed is a personal bookmark. It cannot close a case. Names are self-entered and browser data can be edited or cleared. This demo provides no authenticated approvals, shared inbox or notifications.

Review marks stay in your browser. This independent study reads historical metadata. It makes no changes to government systems and has no Fieldguide integration.

## How it works

Python checks identifiers and prepares a public snapshot. Vercel serves the site. JavaScript checks the totals and filters the snapshot in the browser.

[Explore the interactive architecture](https://enterprise-customer-launch-agent.vercel.app/docs/audit) · [SVG](docs/audit.svg) · [Editable Archify source](docs/audit.archify.json)

![FAC exports flow through Python checks into fac.json. The browser checks and filters reports, stores review marks locally and exports a selected review file.](docs/audit.svg)

Select a component in the [Archify](https://github.com/tt-a1i/archify) viewer to inspect the code behind it. For a worked example using Census ID 247273, open the illustrated walkthrough as a [PNG](docs/audit-map.png) or [PDF](docs/audit-map.pdf).

## Reproduce

Use Python 3.11+ and Node 22.12+. The checked-in snapshot runs with no install.

```sh
npm test
npm run serve
# In another terminal with Playwright installed and Chromium available
CHROMIUM_PATH=/usr/bin/chromium npm run qa
```

Port 8808 serves the static site. Omit CHROMIUM_PATH for Playwright's bundled browser. Set BASE_URL to test another deployment.

To regenerate, use a fresh folder outside the repository. The downloader reuses existing originals.

```sh
python3 scripts/inspect_fac.py /tmp/fac-2022
python3 scripts/build.py /tmp/fac-2022
npm test
```

Check any drift against the published source hashes and investigate before changing snapshot expectations.
