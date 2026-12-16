# Every transfer said SUCCESS. What would you check next?

*By Sidd Chauhan*

If you open [my audit console](https://enterprise-customer-launch-agent.vercel.app) and type **247273** into the search box, you’ll see a report that appears on two lists. One says it transferred successfully. The other says it had a data problem.

Both lists are right.

That small contradiction is why I rebuilt a portfolio project. The original version generated fictional customer records and simulated a migration. For the next version, I wanted to see what an implementation analyst could actually conclude from the records a real migration left behind.

## A receipt for every transfer

The Federal Audit Clearinghouse moved historical audit data from the Census Bureau to the General Services Administration. The agencies used different identifiers, so the government published a file called a crosswalk. Think of it as an address book with an old address and a new one for every report that made the move.

I filtered that file to audit year 2022. All 43,448 rows said `SUCCESS`.

That sounds like an impressive result until you read [how the government defines the file](https://www.fac.gov/data/download/migration/). The crosswalk lists successful transfers. A report that never arrived could be missing from the list entirely. In fact, FAC describes one lost 2022 submission.

So I changed the question. For the reports that did arrive, what else could I learn?

## Two searches, two different conversations

I used Python to match the old and new IDs against two more files. One describes what happened to fields during the move. The other lists audits with known problems.

Back to **247273**. Its inspection record is there. Its invalid record includes 20 entries tied to finding reference numbers. Those numbers help connect a finding to the right part of an audit. I’d ask the source owner to walk through one reference with me and show where it landed.

Now try **196390**. There’s no inspection row in the download. Asking someone to fix a field would be premature. My first question would be, “Should there be an inspection log for this report, and where can we find it?”

That difference shaped the interface. I gave each group its own filter because the next conversation depends on which evidence is missing.

## What I’d bring to a handoff

Across the full crosswalk, **586 submissions appeared in the invalid file and 410 lacked inspection evidence**. Those groups didn’t overlap. That gave me 996 reports to prioritize for follow-up.

There was one more wrinkle. Filtering by problem area alone would miss eight flagged reports that had no field detail in the extracted evidence. If I’d built the review list from field names, those reports would have disappeared precisely because they were harder to explain.

Instead, the console keeps each report on the list by ID. An analyst can open the evidence, mark what they’ve reviewed and export a filtered file for a colleague.

The next time I see a green migration status, I’ll ask what the system had to verify before it could display that word. For this migration, I’d bring two things to the sign-off meeting — the transfer count and a list of questions the transfer count couldn’t answer.

[Explore the demo](https://enterprise-customer-launch-agent.vercel.app) · [Read the validation report](report.md) · [See the code](https://github.com/siddchauhan77/enterprise-customer-launch-agent)
