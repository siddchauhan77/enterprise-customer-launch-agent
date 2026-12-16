# Audit Migration & Validation Console

[Open the console](https://enterprise-customer-launch-agent.vercel.app) · [FAC source](https://www.fac.gov/data/download/migration/) · [Data contract](DATA_CONTRACT.md)

An independent implementation analyst case study using public Federal Audit Clearinghouse migration metadata. The handoff question is whether every successful Census-to-GSA transfer has enough evidence for a reviewer to close it.

## Audit year 2022

| Measured population | Distinct submissions |
|---|---:|
| Successful crosswalk | 43,448 |
| Inspection present | 43,038 |
| Inspection present without invalid record | 42,452 |
| Inspection and invalid record both present | 586 |
| No inspection row | 410 |

Every invalid row joined to a successful transfer. Treating SUCCESS as a quality check would miss 586 submissions. A missing inspection row warrants a request for evidence, not an automatic failure. FAC separately documents a lost submission (DBKEY 247680) outside the crosswalk.

## Walkthrough

1. Open Invalid records. Filter to federal_award for 463 submissions. Inspect the source columns, target field, and evidence counts. Multiple issues can affect one submission.
2. Expand Inspection mappings to compare the recorded transformation rules. Mark a submission reviewed and export the filtered JSON for handoff.
3. Open Without inspection to isolate evidence gaps. Search the complete register by report ID or DBKEY. Source & method lists source links, scope and file checksums.

Review marks are local to this browser and snapshot. This is a read-only analysis of historical metadata, with no writes to FAC or Fieldguide and no claim of client deployment or time savings.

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
