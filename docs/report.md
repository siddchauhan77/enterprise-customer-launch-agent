# Should the 2022 audit migration be signed off?

**Validation report · Sidd Chauhan · Independent implementation study**

[Open the console](https://enterprise-customer-launch-agent.vercel.app) · [Source files](https://www.fac.gov/data/download/migration/) · [Reproduction instructions](../README.md#reproduce)

## Recommendation

Keep the transfer status and the data quality decision separate. All 43,448 submissions in the 2022 crosswalk show `SUCCESS`. Comparing those submissions with two more files identifies **996 cases for follow-up**. I would open two review queues before recommending sign-off and record how each exception was resolved or accepted.

## The record that changes the decision

Census submission `247273` appears in crosswalk row 68157. Its new GSA report ID is `2022-06-CENSUS-0000247273`. Inspection row 273943 provides evidence of processing. A check that stopped there would pass.

Invalid audit row 202 links to that same report. It contains 20 entries mapping `FINDINGREFNUMS` and `ELECAUDITSID` to `reference_number`. Those entries describe one submission. They do not establish 20 separate errors.

The first question for the source owner is whether each migrated reference still points to the intended finding. Answering it requires access to the original filing and destination records. The public console omits the raw values.

## What the comparison measured

The Federal Audit Clearinghouse (FAC) published a crosswalk linking Census IDs to GSA report IDs, an inspection log of transformations and a register of invalid audits. The [Python build](../scripts/build.py) filters by audit year, matches each Census key within 2022 and requires the GSA report ID to agree. A repeated key, missing identifier or unmatched metadata pair stops the build.

| Check | Observed result |
|---|---:|
| Distinct 2022 crosswalk submissions | 43,448 |
| Inspection rows linked to the crosswalk | 43,038 of 43,038 |
| Invalid rows linked to both other files | 586 of 586 |
| Inspection coverage within the crosswalk | 99.06% |
| Crosswalk submissions without an inspection | 410 |
| Inspected submissions without an invalid row | 42,452 |

Because all 586 flagged reports have inspection rows, the 410 without inspections form a separate group. Together they account for 996 of 43,448 submissions, or 2.29%.

The denominator matters. FAC documents a lost 2022 submission, DBKEY `247680`, outside this crosswalk. The published crosswalk describes successful transfers only. It cannot establish what percentage of all original submissions arrived.

## Why the issue counts differ

| Area in the invalid file | Distinct submissions in that area |
|---|---:|
| Federal awards | 463 |
| Findings | 85 |
| Finding text | 21 |
| Corrective action plan text | 29 |

These counts sum to 598. Grouping the snapshot by submission reveals why. Of the 586 flagged submissions, 559 have one area, 18 have two, one has three, and eight have no field mapping in the extracted invalid evidence. For example, DBKEY `201487` has invalid row 1519 but no mapped issue detail.

Counting by area would duplicate some work and leave eight reports out of the queue. Assign work by submission ID and use the area as a filter.

## Proposed handoff

| Queue | First action | Evidence to request before closure |
|---|---|---|
| 586 FAC flags | Implementation analyst and source owner compare relevant fields. Request issue detail where absent. | Verified correction or documented acceptance by the responsible owner |
| 410 missing inspections | Migration owner checks whether a log was expected. Start with DBKEY `196390`, crosswalk row 22. | Matching log or documented explanation and alternative verification |
| 42,452 other matches | Reviewer applies the agreed accuracy checks | Source-to-target comparisons for the selected fields |

The console exports the current selection, review marks, mapping dictionary and source checksums. A review mark records a local action. The implementation team would need to keep formal decisions in its own approval system.

## Evidence and limits

The [snapshot](../fac.json) retains source row IDs, mapping counts and file hashes. The [data contract](../DATA_CONTRACT.md) describes the fields. The [tests](../tests/core.test.mjs) check totals, overlap, lookup, filtering and rejection of duplicate or incomplete input.

These findings measure metadata coverage. They do not establish the accuracy of financial amounts, whether historical issues remain unresolved today or how much time a team would save.

## Testing the proposed handoff

The demo now lets an analyst assign a case, document evidence, request approval and record a second name with a decision. Returning a case for changes requires resubmission. Reopening retains the earlier decision. The sign-off summary covers both queues even if the analyst exports only one filtered selection. A browser mark alone never reduces the number of outstanding decisions. These workflow events are entered locally by the user and are separate from the historical FAC evidence.
