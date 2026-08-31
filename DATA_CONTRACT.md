# Customer Launch Data Contract

## Status

Portfolio simulation. No real customer data enters this project.

## Source

The source generator creates 10,000 deterministic fictional legacy CRM records with seed `20260829`.

Each record includes:

• `legacy_id`

• `company_name`

• `contact_name`

• `contact_email`

• `industry`

• `state`

• `seats`

• `annual_value`

## Seeded data failures

• Missing contact email

• Unsupported state code

• Negative seat count

The profile gate quarantines invalid records. It does not infer or silently repair values.

## Target mapping

Each accepted source record maps to one Salesforce-compatible mock `Account` and one mock `Contact`.

`legacy_id` becomes the external idempotency key source. A retry reuses the same key and skips a completed record.

## Release gates

1. Source intake
2. Data profile
3. Field mapping
4. Zero-write dry-run
5. Named human approval with an immutable scope fingerprint
6. Idempotent execution
7. Count verification or approved rollback

## External system boundary

The current release uses a deterministic Salesforce-compatible mock adapter. It requires no Salesforce account and does not claim an authenticated Salesforce deployment.

A future authenticated adapter must preserve the same interface and controls:

• Read credentials from server-side environment variables

• Never expose tokens in browser code or audit receipts

• Use Salesforce external IDs for upsert safety

• Keep approval scope immutable during execution

• Record request identifiers and response status without customer PII

• Stop on permission, schema, or rate-limit errors

## Limitations

• Fictional customer and generated data

• No production Salesforce organization

• No measured customer adoption

• No external Jira ticket writes in this release

• Browser storage tracks demonstration progress only
