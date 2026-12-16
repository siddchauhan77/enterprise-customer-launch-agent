# All 43,448 transfers said SUCCESS. Which ones would you check first?

*By Sidd Chauhan · An independent study of federal audit data*

Type **247273** into the search box in [my audit console](https://enterprise-customer-launch-agent.vercel.app). You’ll find a report that made it into the new system. You’ll also find it on the government’s list of invalid audits.

Both records are accurate. One tells you where the report went. The other gives you a reason to look inside it.

![The console shows Census ID 247273, its three government record IDs and the flagged reference field](fac-247273.png)

## I started with a receipt

The first version of this project used fictional customer records to simulate a move between systems. I wanted to know what an implementation analyst could prove after a real migration, with only the evidence the migration team left behind.

The [Federal Audit Clearinghouse](https://www.fac.gov/data/download/migration/) publishes that evidence. When historical audit data moved from the Census Bureau to the General Services Administration, the reports got new IDs. The government published a file that pairs each old ID with its new one. That file is called a crosswalk.

I filtered the crosswalk to audit year 2022. All 43,448 rows said `SUCCESS`.

There’s a catch. The crosswalk lists successful transfers. FAC separately documents a lost report, **247680**, that never appears in that count. If I used the crosswalk alone, I could give someone a receipt for each report that arrived. I couldn’t tell them whether everything arrived.

## Three files changed the question

I downloaded the inspection records and invalid audit records for the same year. I used Python to match the Census IDs across the three files. Then I checked that each pair pointed to the same GSA report ID.

You can retrace the search for **247273** in the original files. Look for these values in the `id` column.

| File | ID | What I found |
|---|---:|---|
| [Crosswalk](https://app.fac.gov/dissemination/public-data/gsa/migration/census_gsa_crosswalk.csv) | 68157 | The report transferred successfully. |
| [Inspection](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-inspectionrecord.csv) | 273943 | FAC recorded how it processed the fields. |
| [Invalid audits](https://app.fac.gov/dissemination/public-data/gsa/migration/2022-invalidauditrecord.csv) | 202 | The evidence includes 20 entries for finding references. |

All three point to `2022-06-CENSUS-0000247273`. I’d ask the person responsible for the original filing to pick one reference and show me the finding it points to in each system.

Now try **196390**. Its inspection record is missing from the download. Before anyone edits a field, I’d ask the migration team a simpler question. Should a log exist for this report?

Those two questions led to two groups in the console. **586 reports had a known flag. Another 410 had no matching inspection record.** The remaining 42,452 had an inspection and no flag. Checking the amounts would still require the underlying records.

## Why I gave each report one case

When I added the counts for the four issue areas, I got 598. The invalid file had only 586 reports.

The difference mattered. Nineteen reports appeared in multiple areas. Eight had no mapped issue detail at all. If I handed out work by issue area, two people could investigate the same report while nobody picked up one of those eight.

So I used the report ID to organize the queue. That gave me **996 distinct cases for follow-up**, or 2.29% of the successful transfers. The team can use the issue area to choose a specialist without losing track of the report.

## The test I cared about most

Suppose I filter the screen to show only approved cases. Could that make a migration look ready for sign-off?

I tested it in the browser. I assigned one case, entered a note and approved it with a different alias. After I filtered the list, the only visible case had approval.

The sign-off report still showed **995 cases outstanding**. When I reopened the case, the count went back to 996.

That distinction determines what I’d bring to a meeting. I’d send a specialist a filtered CSV to work through. I’d use the JSON export to show the history behind a decision. For the person responsible for sign-off, I’d print the full summary so they could see every outstanding case across the queue.

The reports and flags come from real government files. I created the review actions for this test. They stay in the browser, and the demo cannot verify who entered them. No one approved a government audit through this project.

The most useful question I can ask at a handoff is now much more specific than “Did the migration work?” It’s **“For each report we still need to check, who has the evidence we need next?”**

[Try the console](https://enterprise-customer-launch-agent.vercel.app) · [Explore the Archify diagram](https://enterprise-customer-launch-agent.vercel.app/docs/audit) · [Read the report](report.md) · [Reproduce the results](../README.md#reproduce)
