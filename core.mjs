export const STAGES = [
  "intake",
  "profiled",
  "mapped",
  "dry_run",
  "approval_pending",
  "approved",
  "executing",
  "completed",
  "rolled_back"
];

export const STAGE_LABELS = {
  intake: "Intake",
  profiled: "Profile",
  mapped: "Map",
  dry_run: "Dry run",
  approval_pending: "Approval",
  approved: "Approved",
  executing: "Write",
  completed: "Verified",
  rolled_back: "Rolled back"
};

export function mulberry32(seed) {
  return function random() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateLegacyRecords(count = 10000, seed = 20260829) {
  const random = mulberry32(seed);
  const industries = ["Logistics", "Healthcare", "Retail", "Manufacturing", "Software"];
  const states = ["TX", "NY", "CA", "NJ", "WA"];
  const records = [];

  for (let index = 0; index < count; index += 1) {
    const number = String(index + 1).padStart(5, "0");
    const invalidKind = index % 97 === 0 ? "missing_email" : index % 131 === 0 ? "invalid_state" : index % 173 === 0 ? "negative_seats" : null;
    records.push({
      legacy_id: `ACME-${number}`,
      company_name: `Customer ${number}`,
      contact_name: `Owner ${number}`,
      contact_email: invalidKind === "missing_email" ? "" : `owner${number}@example.test`,
      industry: industries[Math.floor(random() * industries.length)],
      state: invalidKind === "invalid_state" ? "XX" : states[Math.floor(random() * states.length)],
      seats: invalidKind === "negative_seats" ? -5 : Math.floor(random() * 480) + 20,
      annual_value: Math.floor(random() * 95000) + 5000,
      invalid_kind: invalidKind
    });
  }
  return records;
}

export function validateRecord(record) {
  const reasons = [];
  if (!record.legacy_id) reasons.push("missing_legacy_id");
  if (!record.company_name) reasons.push("missing_company_name");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(record.contact_email)) reasons.push("invalid_contact_email");
  if (!/^(TX|NY|CA|NJ|WA)$/.test(record.state)) reasons.push("unsupported_state");
  if (!Number.isFinite(record.seats) || record.seats <= 0) reasons.push("invalid_seat_count");
  return reasons;
}

export function profileRecords(records) {
  const quarantined = [];
  const accepted = [];
  const reasonCounts = {};
  const seenIds = new Set();

  for (const record of records) {
    const reasons = validateRecord(record);
    if (seenIds.has(record.legacy_id)) reasons.push("duplicate_legacy_id");
    seenIds.add(record.legacy_id);
    if (reasons.length) {
      quarantined.push({ ...record, reasons });
      for (const reason of reasons) reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
    } else {
      accepted.push(record);
    }
  }

  return {
    total: records.length,
    accepted,
    quarantined,
    reasonCounts,
    completeness: records.length ? accepted.length / records.length : 0
  };
}

export function mapToSalesforce(record) {
  return {
    Account: {
      External_Legacy_ID__c: record.legacy_id,
      Name: record.company_name,
      Industry: record.industry,
      BillingState: record.state,
      NumberOfEmployees: record.seats,
      AnnualRevenue: record.annual_value
    },
    Contact: {
      External_Legacy_ID__c: `${record.legacy_id}-CONTACT`,
      Name: record.contact_name,
      Email: record.contact_email
    }
  };
}

export function idempotencyKey(runId, record) {
  return `${runId}:${record.legacy_id}`;
}

export function scopeFingerprint(mapped) {
  const scope = mapped.map((item) => item.source.legacy_id).sort().join("|");
  let hash = 2166136261;
  for (let index = 0; index < scope.length; index += 1) {
    hash ^= scope.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `SCOPE-${mapped.length}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function createRun(records, runId = "RUN-2026-08-29-001") {
  return {
    id: runId,
    stage: "intake",
    sourceCount: records.length,
    profile: null,
    mapped: [],
    approval: null,
    written: [],
    writeKeys: [],
    quarantined: [],
    interruptedAt: null,
    rollbackReceipt: null,
    adapter: { name: "Salesforce-compatible mock", mode: "simulation", authenticated: false },
    audit: [auditEvent("run_created", { sourceCount: records.length }, runId)]
  };
}

export function auditEvent(type, detail, runId, sequence = 0) {
  return {
    receipt_id: `${runId}-${String(sequence).padStart(4, "0")}-${type.toUpperCase()}`,
    type,
    at: new Date(Date.UTC(2026, 7, 29, 12, sequence % 60, 0)).toISOString(),
    detail
  };
}

function appendAudit(run, type, detail) {
  return [...run.audit, auditEvent(type, detail, run.id, run.audit.length)];
}

export function profileRun(run, records) {
  if (run.stage !== "intake") throw new Error("Profile requires intake stage");
  const profile = profileRecords(records);
  return {
    ...run,
    stage: "profiled",
    profile: { total: profile.total, accepted: profile.accepted.length, quarantined: profile.quarantined.length, completeness: profile.completeness, reasonCounts: profile.reasonCounts },
    quarantined: profile.quarantined,
    acceptedRecords: profile.accepted,
    audit: appendAudit(run, "profile_completed", { accepted: profile.accepted.length, quarantined: profile.quarantined.length })
  };
}

export function mapRun(run) {
  if (run.stage !== "profiled") throw new Error("Mapping requires profiled stage");
  const mapped = run.acceptedRecords.map((record) => ({ source: record, target: mapToSalesforce(record) }));
  return { ...run, stage: "mapped", mapped, audit: appendAudit(run, "mapping_completed", { mapped: mapped.length }) };
}

export function dryRun(run) {
  if (run.stage !== "mapped") throw new Error("Dry run requires mapped stage");
  return {
    ...run,
    stage: "dry_run",
    dryRun: { creates: run.mapped.length * 2, updates: 0, deletes: 0, externalWrites: 0 },
    audit: appendAudit(run, "dry_run_completed", { externalWrites: 0, plannedObjects: run.mapped.length * 2 })
  };
}

export function requestApproval(run, requestedBy = "fde@sidd-portfolio.test") {
  if (run.stage !== "dry_run") throw new Error("Approval request requires dry run");
  const approval = {
    status: "pending",
    requestedBy,
    approvedBy: null,
    scope: `${run.mapped.length} Accounts and ${run.mapped.length} Contacts`,
    scopeFingerprint: scopeFingerprint(run.mapped)
  };
  return { ...run, stage: "approval_pending", approval, audit: appendAudit(run, "approval_requested", approval) };
}

export function approveRun(run, approvedBy = "customer-owner@acme.test") {
  if (run.stage !== "approval_pending") throw new Error("Approval requires pending request");
  const approval = { ...run.approval, status: "approved", approvedBy, approvedAt: "2026-08-29T12:06:00.000Z" };
  return { ...run, stage: "approved", approval, audit: appendAudit(run, "approval_granted", approval) };
}

export function executeBatch(run, options = {}) {
  if (!["approved", "executing"].includes(run.stage)) throw new Error("Execution requires approval");
  if (run.approval?.status !== "approved") throw new Error("External writes require approved scope");
  if (run.approval.scopeFingerprint !== scopeFingerprint(run.mapped)) throw new Error("Approved scope changed. Run a new dry-run and approval cycle");
  const batchSize = options.batchSize || run.mapped.length;
  const interruptAfter = options.interruptAfter ?? null;
  const existing = new Set(run.writeKeys);
  const written = [...run.written];
  const keys = [...run.writeKeys];
  let processed = 0;
  let duplicateSkips = 0;

  for (const item of run.mapped) {
    const key = idempotencyKey(run.id, item.source);
    if (existing.has(key)) {
      duplicateSkips += 1;
      continue;
    }
    if (interruptAfter !== null && processed >= interruptAfter) break;
    if (processed >= batchSize) break;
    existing.add(key);
    keys.push(key);
    written.push({ key, legacyId: item.source.legacy_id, account: item.target.Account.Name, simulatedSalesforceId: `001SIM${String(written.length + 1).padStart(9, "0")}` });
    processed += 1;
  }

  const completed = written.length === run.mapped.length;
  const interruptedAt = completed ? null : written.length;
  const detail = { processed, writtenTotal: written.length, duplicateSkips, interruptedAt };
  return {
    ...run,
    stage: completed ? "completed" : "executing",
    written,
    writeKeys: keys,
    interruptedAt,
    audit: appendAudit(run, completed ? "write_verified" : "write_interrupted", detail)
  };
}

export function rollbackRun(run, approvedBy = "customer-owner@acme.test") {
  if (!["executing", "completed"].includes(run.stage)) throw new Error("Rollback requires written records");
  if (!approvedBy) throw new Error("Rollback requires human approval");
  const rollbackReceipt = { approvedBy, removed: run.written.length, restoredBaseline: true };
  return {
    ...run,
    stage: "rolled_back",
    written: [],
    writeKeys: [],
    rollbackReceipt,
    audit: appendAudit(run, "rollback_completed", rollbackReceipt)
  };
}

export function serializeRun(run) {
  const { acceptedRecords, mapped, quarantined, ...compact } = run;
  return { ...compact, mappedCount: mapped.length, quarantineCount: quarantined.length };
}
