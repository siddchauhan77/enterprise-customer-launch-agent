import {
  STAGE_LABELS,
  STAGES,
  approveRun,
  createRun,
  dryRun,
  executeBatch,
  generateLegacyRecords,
  mapRun,
  profileRun,
  requestApproval,
  rollbackRun,
  serializeRun
} from "./core.mjs";

const STORAGE_KEY = "customer-launch-run-v1";
const records = generateLegacyRecords();
let run = restoreRun() || createRun(records);

const stageAction = document.querySelector("#stage-action");
const primaryAction = document.querySelector("#primary-action");
const interruptAction = document.querySelector("#interrupt-action");
const rollbackAction = document.querySelector("#rollback-action");
const feedback = document.querySelector("#action-feedback");

const actionContent = {
  intake: ["Profile the source", "Inspect completeness, uniqueness, location values, email format, and seat counts before mapping anything.", "Run profile"],
  profiled: ["Review and map", "Convert accepted legacy fields into Salesforce-compatible Account and Contact objects. Quarantined rows stay outside the write path.", "Generate mapping"],
  mapped: ["Preview every change", "Calculate planned creates, updates, and deletes without sending an external request.", "Run dry-run"],
  dry_run: ["Request customer approval", "Freeze the proposed scope and send it to a named customer owner. Execution remains blocked.", "Request approval"],
  approval_pending: ["Approve the bounded scope", "Confirm the approver identity and approve only the previewed Account and Contact creates.", "Approve migration"],
  approved: ["Execute the first batch", "Write through the mock adapter using one idempotency key per legacy record. The approved scope fingerprint must still match.", "Start migration"],
  executing: ["Resume safely", "Continue after the seeded interruption. Existing idempotency keys skip records already written.", "Retry remaining records"],
  completed: ["Verify or roll back", "The expected record count and write receipts match. A human-approved rollback remains available.", "Download final receipt"],
  rolled_back: ["Baseline restored", "All simulated writes were removed through an approved rollback. Start a new run to repeat the case.", "Download rollback receipt"]
};

function restoreRun() {
  try {
    const snapshot = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!snapshot) return null;
    let restored = { ...createRun(records), ...snapshot, quarantined: [], acceptedRecords: [] };
    if (snapshot.stage !== "intake") {
      const profiled = profileRun(createRun(records, snapshot.id), records);
      restored.acceptedRecords = profiled.acceptedRecords;
      restored.quarantined = profiled.quarantined;
    }
    if (["mapped", "dry_run", "approval_pending", "approved", "executing", "completed", "rolled_back"].includes(snapshot.stage)) {
      restored = mapRun({ ...restored, stage: "profiled" });
      restored = { ...restored, ...snapshot };
    }
    return restored;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function persist() {
  const { acceptedRecords, mapped, quarantined, ...snapshot } = run;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

function compactNumber(value) {
  return value === null || value === undefined ? "—" : Intl.NumberFormat("en-US").format(value);
}

function downloadJson(name, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function stageIndex(stage) {
  return STAGES.indexOf(stage);
}

function proofCards() {
  const tests = [
    ["No silent repair", "Invalid rows enter quarantine with reason codes.", Boolean(run.profile)],
    ["Zero pre-approval writes", "Dry-run records zero external writes.", Boolean(run.dryRun?.externalWrites === 0)],
    ["Named human approval", "Execution requires an approved identity and frozen scope.", run.approval?.status === "approved"],
    ["Approval scope integrity", "A scope fingerprint blocks execution if mapped records change after approval.", run.stage === "completed" || run.stage === "rolled_back"],
    ["Retry deduplication", "Idempotency keys keep retries from writing duplicates.", run.stage === "completed" || run.stage === "rolled_back"],
    ["Expected count verified", "Accepted records equal unique completed writes.", run.stage === "completed"],
    ["Rollback receipt", "Approved rollback records removals and restored baseline.", Boolean(run.rollbackReceipt?.restoredBaseline)],
    ["Audit coverage", "Every gate produces a machine-readable evidence receipt.", run.audit.length >= 6],
    ["Honest production claim", "The UI labels the target adapter as unauthenticated simulation.", true]
  ];
  return tests;
}

function render() {
  document.querySelector("#stage-badge").textContent = STAGE_LABELS[run.stage];
  document.querySelector("#source-count").textContent = compactNumber(run.sourceCount);
  document.querySelector("#accepted-count").textContent = compactNumber(run.profile?.accepted);
  document.querySelector("#quarantine-count").textContent = compactNumber(run.profile?.quarantined);
  document.querySelector("#write-count").textContent = compactNumber(run.written.length);
  document.querySelector("#write-note").textContent = run.approval?.status === "approved" ? "Approved mock writes" : "Blocked pending approval";

  const currentIndex = stageIndex(run.stage);
  document.querySelector("#pipeline").innerHTML = STAGES.slice(0, 8).map((stage, index) => {
    const state = index < currentIndex ? "complete" : index === currentIndex ? "active" : "";
    return `<div class="pipeline-step ${state}">${STAGE_LABELS[stage]}</div>`;
  }).join("");

  const [title, description, label] = actionContent[run.stage];
  document.querySelector("#action-title").textContent = title;
  document.querySelector("#action-description").textContent = description;
  document.querySelector("#step-number").textContent = String(Math.min(currentIndex + 1, 8)).padStart(2, "0");
  stageAction.textContent = label;
  primaryAction.textContent = label;
  document.querySelector("#approval-box").hidden = run.stage !== "approval_pending";
  interruptAction.hidden = run.stage !== "approved";
  rollbackAction.hidden = !["executing", "completed"].includes(run.stage);

  document.querySelector("#audit-list").innerHTML = [...run.audit].reverse().slice(0, 12).map((event) => `
    <li>
      <span class="audit-pip"></span>
      <div><strong>${event.type.replaceAll("_", " ")}</strong><span>${event.receipt_id}</span></div>
      <time>${event.at.slice(11, 16)}</time>
    </li>`).join("");

  document.querySelector("#proof-grid").innerHTML = proofCards().map(([titleText, detail, passed]) => `
    <article class="proof-card ${passed ? "passed" : ""}">
      <span class="proof-status">${passed ? "EVIDENCE READY" : "PENDING"}</span>
      <strong>${titleText}</strong>
      <p>${detail}</p>
    </article>`).join("");
  persist();
}

function advance() {
  feedback.textContent = "";
  try {
    switch (run.stage) {
      case "intake": run = profileRun(run, records); feedback.textContent = `${run.profile.accepted} accepted. ${run.profile.quarantined} quarantined.`; break;
      case "profiled": run = mapRun(run); feedback.textContent = `${run.mapped.length} Account and Contact mappings created.`; break;
      case "mapped": run = dryRun(run); feedback.textContent = `${run.dryRun.plannedObjects} planned creates. Zero external writes.`; break;
      case "dry_run": run = requestApproval(run); feedback.textContent = "Scope frozen. Execution remains blocked."; break;
      case "approval_pending": run = approveRun(run, document.querySelector("#approver").value.trim()); feedback.textContent = `Approved by ${run.approval.approvedBy}. Scope ${run.approval.scopeFingerprint}.`; break;
      case "approved": run = executeBatch(run); feedback.textContent = `${run.written.length} unique customer records written and verified.`; break;
      case "executing": run = executeBatch(run); feedback.textContent = `${run.written.length} unique writes after safe retry. Duplicate writes: 0.`; break;
      case "completed": downloadJson(`${run.id}-final-receipt.json`, serializeRun(run)); break;
      case "rolled_back": downloadJson(`${run.id}-rollback-receipt.json`, serializeRun(run)); break;
    }
    render();
  } catch (error) {
    feedback.textContent = error.message;
  }
}

stageAction.addEventListener("click", advance);
primaryAction.addEventListener("click", () => { document.querySelector("#run-title").scrollIntoView({ behavior: "smooth" }); advance(); });
interruptAction.addEventListener("click", () => {
  run = executeBatch(run, { interruptAfter: 2117 });
  feedback.textContent = "Connection interrupted after 2,117 writes. Retry path is ready.";
  render();
});
rollbackAction.addEventListener("click", () => {
  run = rollbackRun(run);
  feedback.textContent = `Rollback removed ${run.rollbackReceipt.removed} simulated records and restored the baseline.`;
  render();
});
document.querySelector("#download-audit").addEventListener("click", () => downloadJson(`${run.id}-audit.json`, run.audit));
document.querySelector("#reset-button").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  run = createRun(records);
  feedback.textContent = "New simulation run ready.";
  render();
});

render();
