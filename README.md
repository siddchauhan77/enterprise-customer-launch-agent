# Enterprise Customer Launch Agent

An FDE portfolio case study showing a safe customer-data launch workflow.

## Problem

A customer wants to move 10,000 legacy CRM records into Salesforce. Invalid fields, interrupted jobs, duplicate retries, and unapproved writes create operational and financial risk.

## Process

The app profiles the source, quarantines invalid records, maps accepted records, previews changes, requests approval, executes idempotent simulated writes, resumes after interruption, and produces evidence receipts.

## Payoff

The decision owner sees the proposed scope before any write. The operator sees exactly which records failed. A retry does not duplicate prior work. An approved rollback restores the simulated baseline.

## Honest boundary

This release uses a simulated Salesforce adapter and fictional data. It does not claim real customer deployment, production ownership, or customer adoption.

## Run locally

```bash
npm test
npm run serve
```

Open `http://localhost:8808`.

## Demo path

1. Profile source data
2. Generate mapping
3. Run dry-run
4. Request approval
5. Approve migration
6. Simulate interruption
7. Retry remaining records
8. Download the audit receipt or approve rollback

## Acceptance criteria

• No write before approval

• Invalid rows remain quarantined with reasons

• Retry produces zero duplicate writes

• Every material gate creates an audit receipt

• Rollback requires a named human and restores the baseline

• UI labels the external connector as a simulation

See [DATA_CONTRACT.md](DATA_CONTRACT.md) for field mappings and boundaries.
