import test from "node:test";
import assert from "node:assert/strict";
import {
  approveRun,
  createRun,
  dryRun,
  executeBatch,
  generateLegacyRecords,
  mapRun,
  profileRun,
  requestApproval,
  rollbackRun
} from "../core.mjs";

function approvedRun(count = 10000) {
  const records = generateLegacyRecords(count);
  let run = createRun(records);
  run = profileRun(run, records);
  run = mapRun(run);
  run = dryRun(run);
  run = requestApproval(run);
  run = approveRun(run);
  return run;
}

test("generates deterministic source data", () => {
  assert.deepEqual(generateLegacyRecords(10, 42), generateLegacyRecords(10, 42));
});

test("profiles invalid rows without silent repair", () => {
  const records = generateLegacyRecords(1000);
  const run = profileRun(createRun(records), records);
  assert.equal(run.profile.total, 1000);
  assert.ok(run.profile.quarantined > 0);
  assert.equal(run.profile.accepted + run.profile.quarantined, 1000);
  assert.ok(run.profile.reasonCounts.invalid_contact_email > 0);
  assert.ok(run.profile.reasonCounts.unsupported_state > 0);
  assert.ok(run.profile.reasonCounts.invalid_seat_count > 0);
});

test("blocks execution before approval", () => {
  const records = generateLegacyRecords(100);
  let run = profileRun(createRun(records), records);
  run = mapRun(run);
  run = dryRun(run);
  assert.throws(() => executeBatch(run), /requires approval/);
  assert.equal(run.dryRun.externalWrites, 0);
});

test("requires the correct order of release gates", () => {
  const records = generateLegacyRecords(50);
  const run = createRun(records);
  assert.throws(() => mapRun(run), /profiled stage/);
  assert.throws(() => dryRun(run), /mapped stage/);
  assert.throws(() => requestApproval(run), /dry run/);
  assert.throws(() => approveRun(run), /pending request/);
});

test("resumes after interruption without duplicate writes", () => {
  let run = approvedRun(1000);
  const accepted = run.profile.accepted;
  run = executeBatch(run, { interruptAfter: 217 });
  assert.equal(run.stage, "executing");
  assert.equal(run.written.length, 217);
  const firstKeys = new Set(run.writeKeys);
  run = executeBatch(run);
  assert.equal(run.stage, "completed");
  assert.equal(run.written.length, accepted);
  assert.equal(new Set(run.writeKeys).size, accepted);
  for (const key of firstKeys) assert.ok(run.writeKeys.includes(key));
});

test("replaying a completed batch does not create duplicates", () => {
  let run = approvedRun(500);
  run = executeBatch(run);
  const count = run.written.length;
  const replay = executeBatch({ ...run, stage: "executing" });
  assert.equal(replay.written.length, count);
  assert.equal(new Set(replay.writeKeys).size, count);
});

test("approved rollback restores an empty baseline", () => {
  let run = approvedRun(500);
  run = executeBatch(run);
  const written = run.written.length;
  run = rollbackRun(run);
  assert.equal(run.stage, "rolled_back");
  assert.equal(run.written.length, 0);
  assert.equal(run.writeKeys.length, 0);
  assert.equal(run.rollbackReceipt.removed, written);
  assert.equal(run.rollbackReceipt.restoredBaseline, true);
});

test("rejects rollback without a human identity", () => {
  let run = approvedRun(100);
  run = executeBatch(run);
  assert.throws(() => rollbackRun(run, ""), /human approval/);
});

test("every material gate produces an audit receipt", () => {
  let run = approvedRun(300);
  run = executeBatch(run, { interruptAfter: 20 });
  run = executeBatch(run);
  const types = new Set(run.audit.map((event) => event.type));
  for (const expected of ["run_created", "profile_completed", "mapping_completed", "dry_run_completed", "approval_requested", "approval_granted", "write_interrupted", "write_verified"]) {
    assert.ok(types.has(expected), `missing ${expected}`);
  }
});

test("uses one idempotency key per accepted legacy record", () => {
  let run = approvedRun(250);
  run = executeBatch(run);
  assert.equal(run.writeKeys.length, run.profile.accepted);
  assert.equal(new Set(run.writeKeys).size, run.profile.accepted);
});

test("blocks execution when approved scope changes", () => {
  let run = approvedRun(250);
  run = { ...run, mapped: run.mapped.slice(0, -1) };
  assert.throws(() => executeBatch(run), /Approved scope changed/);
  assert.equal(run.written.length, 0);
});

test("discloses an unauthenticated simulation adapter", () => {
  const run = createRun(generateLegacyRecords(10));
  assert.deepEqual(run.adapter, { name: "Salesforce-compatible mock", mode: "simulation", authenticated: false });
});
