"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenTransferArgs = exports.contractCallMessage = exports.V3_FULL_LEN = void 0;
exports.planPqMigration = planPqMigration;
exports.pqStepKey = pqStepKey;
exports.newPqJournal = newPqJournal;
exports.resumePqJournal = resumePqJournal;
exports.markPqStep = markPqStep;
exports.pqJournalProgress = pqJournalProgress;
/**
 * v2 (or v1) → v3 account migration planner and journal (P23-T13).
 *
 * Scope: only state that a signed transaction can move.
 *
 * | State | Movable by this tool | How |
 * |---|---|---|
 * | Native SPC (available) | yes | PQ self-transfer (v3/v4 envelope) |
 * | SRC-20 token balances (`bal:<addr>`) | yes | signed `callContract` `transfer` |
 * | Native SPC locked as stake | no | unstake first |
 * | Operator stake registry (u64 keyed) | no | re-stake from the v3 key |
 * | Contract roles / allowances | no | re-grant against the v3 address |
 * | KYC SBTs | no | issuer re-issues |
 *
 * Token moves still use the Ed25519 caller-auth path (`verifyContractCallerAuth`
 * only accepts Ed25519 today), even though the native move uses a PQ envelope.
 * This is documented in `docs/pq-migration-runbook.md`.
 */
const legacy_migration_js_1 = require("./legacy-migration.js");
Object.defineProperty(exports, "contractCallMessage", { enumerable: true, get: function () { return legacy_migration_js_1.contractCallMessage; } });
Object.defineProperty(exports, "tokenTransferArgs", { enumerable: true, get: function () { return legacy_migration_js_1.tokenTransferArgs; } });
/** 44 Base58 chars + ".sp". */
exports.V3_FULL_LEN = 47;
function isRawInteger(s) {
    return /^[0-9]+$/.test(s) && s.length > 0;
}
function isSourceAddress(a) {
    return (a.length === legacy_migration_js_1.V1_ADDRESS_LEN || a.length === legacy_migration_js_1.V2_FULL_LEN) && a.endsWith(".sp");
}
function isV3Address(a) {
    return a.length === exports.V3_FULL_LEN && a.endsWith(".sp");
}
/**
 * Build an ordered PQ migration plan. Pure: no I/O, safe to snapshot in tests.
 */
function planPqMigration(input) {
    const feeBp = input.feeBp ?? legacy_migration_js_1.DEFAULT_FEE_BP;
    const plan = {
        source: input.source,
        target: input.target,
        feeBp,
        steps: [],
        blocked: [],
        warnings: [],
    };
    if (!isSourceAddress(input.source)) {
        plan.blocked.push(`source ${input.source || "<empty>"} is not a v1/v2 address (${legacy_migration_js_1.V1_ADDRESS_LEN} or ${legacy_migration_js_1.V2_FULL_LEN} chars + .sp)`);
    }
    if (!isV3Address(input.target)) {
        plan.blocked.push(`target ${input.target || "<empty>"} is not a v3 address (${exports.V3_FULL_LEN} chars + .sp)`);
    }
    if (plan.blocked.length > 0)
        return plan;
    if (input.source === input.target)
        plan.blocked.push("source and target are the same address");
    if (!isRawInteger(input.nativeAvailable)) {
        plan.blocked.push(`nativeAvailable is not an integer amount: ${input.nativeAvailable}`);
    }
    else {
        const available = BigInt(input.nativeAvailable);
        const amount = (0, legacy_migration_js_1.amountAfterFee)(available, feeBp);
        if (available <= 0n) {
            plan.warnings.push("no spendable native balance");
        }
        else if (amount <= 0n) {
            plan.blocked.push(`available balance ${available} is smaller than the transfer fee`);
        }
        else {
            plan.steps.push({
                kind: "native",
                label: `native SPC ${amount}μ (fee ${(0, legacy_migration_js_1.transferFee)(amount, feeBp)}μ)`,
                amount: amount.toString(),
            });
        }
    }
    const staked = input.nativeStaked ?? "0";
    if (isRawInteger(staked) && BigInt(staked) > 0n) {
        plan.warnings.push(`${staked}μ is locked as stake; unstake first, then re-stake from the v3 address`);
    }
    for (const t of input.tokens ?? []) {
        if (!isRawInteger(t.raw)) {
            plan.warnings.push(`${t.symbol || t.contract}: balance is not an integer (${t.raw})`);
            continue;
        }
        if (BigInt(t.raw) <= 0n)
            continue;
        plan.steps.push({
            kind: "token",
            label: `${t.symbol || t.contract} ${t.raw}`,
            contract: t.contract,
            symbol: t.symbol,
            amount: t.raw,
        });
    }
    if (plan.steps.some((s) => s.kind === "token")) {
        plan.warnings.push("token moves use Ed25519 caller auth (the contract path is not PQ yet) and require an SRC-20 `transfer` method");
    }
    plan.warnings.push("contract roles, allowances and KYC SBTs are keyed by address and are NOT moved");
    return plan;
}
/** Stable identity of a step across re-plans. */
function pqStepKey(step) {
    return step.kind === "token" ? `token:${step.contract}` : "native";
}
function newPqJournal(plan, chainId, now = new Date()) {
    const ts = now.toISOString();
    return {
        version: 1,
        source: plan.source,
        target: plan.target,
        chainId: String(chainId),
        startedAt: ts,
        updatedAt: ts,
        steps: plan.steps.map((s) => ({
            kind: s.kind,
            contract: s.contract,
            symbol: s.symbol,
            amount: s.amount,
            status: "pending",
        })),
    };
}
/**
 * Merge a fresh plan into an existing journal. Refuses a mismatched source or
 * target; keeps `done` steps with an unchanged amount (idempotent resume);
 * resets changed/failed steps to `pending`; marks vanished steps `skipped`.
 */
function resumePqJournal(existing, plan, now = new Date()) {
    if (existing.source !== plan.source || existing.target !== plan.target) {
        throw new Error(`journal is for ${existing.source} → ${existing.target}, not ${plan.source} → ${plan.target}`);
    }
    const ts = now.toISOString();
    const previous = new Map(existing.steps.map((s) => [pqStepKey(s), s]));
    const planned = new Set(plan.steps.map(pqStepKey));
    const steps = plan.steps.map((s) => {
        const key = pqStepKey(s);
        const prev = previous.get(key);
        if (!prev) {
            return { kind: s.kind, contract: s.contract, symbol: s.symbol, amount: s.amount, status: "pending", at: ts };
        }
        if (prev.status === "done" && prev.amount === s.amount)
            return { ...prev, at: ts };
        return { ...prev, amount: s.amount, status: "pending", error: undefined, hash: undefined, at: ts };
    });
    for (const prev of existing.steps) {
        if (!planned.has(pqStepKey(prev)) && prev.status !== "skipped") {
            steps.push({ ...prev, status: "skipped", at: ts });
        }
    }
    return { ...existing, updatedAt: ts, steps };
}
/** Record the outcome of one step. Returns a new journal (never mutates). */
function markPqStep(journal, key, status, opts = {}) {
    const ts = (opts.now ?? new Date()).toISOString();
    let found = false;
    const steps = journal.steps.map((s) => {
        if (pqStepKey(s) !== key)
            return s;
        found = true;
        return { ...s, status, hash: opts.hash ?? s.hash, error: opts.error, at: ts };
    });
    if (!found)
        throw new Error(`no journal step for ${key}`);
    return { ...journal, updatedAt: ts, steps };
}
function pqJournalProgress(journal) {
    const total = journal.steps.length;
    const done = journal.steps.filter((s) => s.status === "done").length;
    const failed = journal.steps.filter((s) => s.status === "failed").length;
    const open = journal.steps.filter((s) => s.status === "pending" || s.status === "failed").length;
    return { done, total, failed, complete: total > 0 && open === 0 };
}
//# sourceMappingURL=pq-migration.js.map