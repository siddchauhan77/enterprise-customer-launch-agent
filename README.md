# Enterprise Customer Launch Agent

An inspectable launch workflow for moving customer records into an enterprise system without silent data loss, duplicate retries, scope drift, or unapproved writes.

![Enterprise Customer Launch Agent cover](assets/enterprise-customer-launch-cover.png)

[Live demo](https://enterprise-customer-launch-agent.vercel.app) | [Data contract](DATA_CONTRACT.md) | [Core workflow](core.mjs) | [Tests](tests/core.test.mjs)

## 30-second brief

| Question | Answer |
| --- | --- |
| Who is this for? | An implementation lead, RevOps owner, or customer team approving a CRM migration. |
| What is the costly problem? | Bad source data, accidental scope changes, interrupted jobs, duplicate writes, and weak rollback evidence turn a routine migration into operational risk. |
| What did I build? | A deterministic launch workflow that profiles and quarantines records, previews the write scope, requires named approval, resumes idempotently, and emits audit receipts. |
| What changed in the system? | 10,000 fictional records became 9,763 accepted records and 237 quarantined records. The workflow blocks writes before approval and retries without duplicating completed records. |
| What remains unproved? | Authenticated Salesforce integration, real customer use, production ownership, adoption, and financial impact. |

## Why a company pays for this

A migration creates value only when the destination data is trustworthy and the launch does not create a second cleanup project.

| Business risk | System control | Value mechanism |
| --- | --- | --- |
| Invalid records pollute the destination | Typed validation and reason-coded quarantine | Less downstream cleanup and fewer support escalations |
| Stakeholders approve one scope but a different scope runs | Immutable `scopeFingerprint()` checked at execution | Preserves approval integrity |
| A job fails halfway through | External idempotency keys and resumable batches | Avoids duplicate accounts and contacts |
| Operators cannot explain what happened | Deterministic audit receipts at every material gate | Faster review, handoff, and incident reconstruction |
| A completed launch needs reversal | Named rollback approval and restoration receipt | Creates a controlled recovery path |

These are economic mechanisms, not measured customer outcomes. This portfolio release uses fictional data and a mock adapter.

## System architecture

```mermaid
flowchart LR
    A[10,000 fictional CRM records] --> B[Profile and validate]
    B --> C[9,763 accepted]
    B --> Q[237 quarantined with reasons]
    C --> D[Map Account and Contact objects]
    D --> E[Zero-write dry run]
    E --> F[Named approval and scope fingerprint]
    F --> G[Salesforce-compatible mock adapter]
    G --> H{Batch status}
    H -->|Interrupted| I[Resume with idempotency keys]
    I --> H
    H -->|Complete| J[Count verification and audit receipt]
    J --> K[Approved rollback path]
```

## Verified proof

| Evidence | Result | Where to inspect |
| --- | ---: | --- |
| Deterministic source records | 10,000 | `generateLegacyRecords()` in [core.mjs](core.mjs) |
| Accepted records | 9,763 | Profile step in the live demo and test fixtures |
| Quarantined records | 237 | Reason-coded quarantine in the live demo |
| External writes during dry run | 0 | `dryRun()` and audit receipt |
| Duplicate writes after interrupted retry | 0 | `idempotencyKey()` and retry test |
| Approval-scope drift | Blocked | `scopeFingerprint()` execution check |
| Deterministic tests | 12 / 12 passed | [tests/core.test.mjs](tests/core.test.mjs) |

## The important engineering choices

### Quarantine instead of silent repair

Missing emails, unsupported states, and invalid seat counts remain visible. The workflow does not infer values to force a clean-looking migration.

### Approval attaches to an exact scope

A named approval is not a generic permission slip. It includes a deterministic fingerprint of the mapped record set. Any post-approval scope change stops execution and requires a new dry run.

### Retry means resume, not repeat

Every accepted source record receives an external idempotency key. After a simulated interruption, the next batch skips completed records and continues from the remaining set.

### Rollback is another governed operation

Rollback requires a named human and produces a receipt. It is not an invisible reset button.

## Inspect it in five minutes

1. Open the [live demo](https://enterprise-customer-launch-agent.vercel.app).
2. Profile the source and inspect the quarantine reasons.
3. Generate the mapping and run the zero-write preview.
4. Request and grant named approval.
5. Simulate an interruption, retry the remaining records, then download the receipt or approve rollback.

## Honest boundary

This is a portfolio simulation with deterministic fictional records and a Salesforce-compatible mock adapter. It requires no Salesforce account.

It proves workflow design, data contracts, validation, human approval gates, idempotent retry, rollback, auditability, and test design. It does not claim authenticated Salesforce work, customer deployment, production service ownership, adoption, or revenue impact.

## Run locally

```bash
npm test
npm run serve
```

Open `http://localhost:8808`.

Built by [Sidd Chauhan](https://siddchauhan.vercel.app) as evidence for AI Solutions Engineer, Forward Deployed Engineer, and enterprise implementation roles.
