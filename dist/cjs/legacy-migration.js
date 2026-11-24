"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_FEE_BP = exports.V2_FULL_LEN = exports.V1_ADDRESS_LEN = void 0;
exports.amountAfterFee = amountAfterFee;
exports.transferFee = transferFee;
exports.planMigration = planMigration;
exports.tokenTransferArgs = tokenTransferArgs;
exports.contractCallMessage = contractCallMessage;
exports.nativeMigrationPreimage = nativeMigrationPreimage;
exports.stepKey = stepKey;
exports.newJournal = newJournal;
exports.resumeJournal = resumeJournal;
exports.markStep = markStep;
exports.journalProgress = journalProgress;
/**
 * v1 → v2 account migration planner and journal.
 *
 * Scope: only state that *can* be moved by a signed transaction is planned.
 *
 * | State | Movable by this tool | How |
 * |---|---|---|
 * | Native SPC (available) | yes | signed `sendTransaction` self-transfer |
 * | SRC-20 token balances (`bal:<addr>` keys) | yes | signed `callContract` `transfer` |
 * | Native SPC locked as stake (`Account.staked`) | no | unstake first (operator step) |
 * | Operator stake registry (`stake.zig`, keyed by u64) | no | re-stake from the v2 key |
 * | Contract roles / allowances | no | re-grant against the v2 address |
 * | KYC SBTs | no | issuer re-issues |
 *
 * The non-movable rows need a node-side state rekey (a consensus upgrade). See
 * `docs/legacy-migration.md` §4 for the design; this module deliberately does
 * not pretend to move them.
 */
const domain_js_1 = require("./domain.js");
exports.V1_ADDRESS_LEN = 15;
exports.V2_FULL_LEN = 25;
/** `state_machine.TRANSFER_FEE_BP`: 0.1% charged on top of the amount. */
exports.DEFAULT_FEE_BP = 10;
/** Largest amount that leaves `amount + fee <= raw` with `fee = floor(amount * bp / 10000)`. */
function amountAfterFee(raw, feeBp = exports.DEFAULT_FEE_BP) {
    if (raw <= 0n)
        return 0n;
    if (feeBp <= 0)
        return raw;
    const bp = BigInt(feeBp);
    let amount = (raw * 10000n) / (10000n + bp);
    // The closed form ignores fee rounding (floor), so the true maximum can be a
    // few units higher. Nudge up while the next unit is still affordable. The
    // bound guarantees termination even for absurd fee rates.
    for (let i = 0; i < 32; i++) {
        const next = amount + 1n;
        if (next + (next * bp) / 10000n > raw)
            break;
        amount = next;
    }
    return amount;
}
/** `transferFee` exactly as the state machine computes it. */
function transferFee(amount, feeBp = exports.DEFAULT_FEE_BP) {
    if (feeBp <= 0)
        return 0n;
    return (amount * BigInt(feeBp)) / 10000n;
}
function isRawInteger(s) {
    return /^[0-9]+$/.test(s) && s.length > 0;
}
function isV1Address(a) {
    return a.length === exports.V1_ADDRESS_LEN && a.endsWith(".sp");
}
function isV2Address(a) {
    return a.length === exports.V2_FULL_LEN && a.endsWith(".sp");
}
/**
 * Build an ordered plan. Pure: no I/O, so it is safe to run offline and to
 * snapshot in tests.
 */
function planMigration(input) {
    const feeBp = input.feeBp ?? exports.DEFAULT_FEE_BP;
    const plan = {
        v1: input.v1,
        v2: input.v2,
        feeBp,
        steps: [],
        blocked: [],
        warnings: [],
    };
    if (!isV1Address(input.v1)) {
        plan.blocked.push(`source ${input.v1 || "<empty>"} is not a v1 address (${exports.V1_ADDRESS_LEN} chars + .sp)`);
    }
    if (!isV2Address(input.v2)) {
        plan.blocked.push(`target ${input.v2 || "<empty>"} is not a v2 address (${exports.V2_FULL_LEN} chars + .sp)`);
    }
    if (plan.blocked.length > 0)
        return plan;
    if (!isRawInteger(input.nativeAvailable)) {
        plan.blocked.push(`nativeAvailable is not an integer amount: ${input.nativeAvailable}`);
    }
    else {
        const available = BigInt(input.nativeAvailable);
        const amount = amountAfterFee(available, feeBp);
        if (available <= 0n) {
            plan.warnings.push("no spendable native balance");
        }
        else if (amount <= 0n) {
            plan.blocked.push(`available balance ${available} is smaller than the transfer fee`);
        }
        else {
            plan.steps.push({
                kind: "native",
                label: `native SPC ${amount}μ (fee ${transferFee(amount, feeBp)}μ)`,
                amount: amount.toString(),
            });
        }
    }
    const staked = input.nativeStaked ?? "0";
    if (isRawInteger(staked) && BigInt(staked) > 0n) {
        plan.warnings.push(`${staked}μ is locked as stake; unstake first, then re-stake from the v2 address`);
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
    if (plan.steps.some(s => s.kind === "token")) {
        plan.warnings.push("token moves are signed contract calls: each contract must expose the SRC-20 `transfer` method");
    }
    plan.warnings.push("contract roles, allowances and KYC SBTs are keyed by address and are NOT moved");
    return plan;
}
/** Args string the SRC-20 `transfer` entrypoint parses: `"{to}|{raw}"`. */
function tokenTransferArgs(v2, raw) {
    return `${v2}|${raw}`;
}
/**
 * Message verified by `RpcServer.verifyContractCallerAuth`:
 * the raw UTF-8 string `"{contract}|{method}|{args}|{ts_ms}|{nonce}"`.
 * Note: no domain tag and no hash — sign these exact bytes.
 */
function contractCallMessage(contract, method, args, timestampMs, nonce) {
    return new TextEncoder().encode(`${contract}|${method}|${args}|${timestampMs}|${nonce}`);
}
/** Chain-id bound preimage for the native self-transfer (v2 signature domain). */
function nativeMigrationPreimage(chainId, v1, v2, amount, nonce) {
    return (0, domain_js_1.transferPreimage)(chainId, v1, v2, amount, nonce);
}
/** Stable identity of a step across re-plans (amounts may change on re-deposit). */
function stepKey(step) {
    return step.kind === "token" ? `token:${step.contract}` : "native";
}
function newJournal(plan, chainId, now = new Date()) {
    const ts = now.toISOString();
    return {
        version: 1,
        v1: plan.v1,
        v2: plan.v2,
        chainId: String(chainId),
        startedAt: ts,
        updatedAt: ts,
        steps: plan.steps.map(s => ({
            kind: s.kind,
            contract: s.contract,
            symbol: s.symbol,
            amount: s.amount,
            status: "pending",
        })),
    };
}
/**
 * Merge a fresh plan into an existing journal.
 *
 * - Refuses to reuse a journal for a different source or target address.
 * - A step already `done` with the same amount keeps its hash (idempotent
 *   resume). If the on-chain amount changed (new deposits), the step resets to
 *   `pending` with the new amount so the difference is moved.
 * - Steps that no longer appear in the plan are marked `skipped`.
 */
function resumeJournal(existing, plan, now = new Date()) {
    if (existing.v1 !== plan.v1 || existing.v2 !== plan.v2) {
        throw new Error(`journal is for ${existing.v1} → ${existing.v2}, not ${plan.v1} → ${plan.v2}`);
    }
    const ts = now.toISOString();
    const previous = new Map(existing.steps.map(s => [stepKey(s), s]));
    const planned = new Set(plan.steps.map(stepKey));
    const steps = plan.steps.map(s => {
        const key = stepKey(s);
        const prev = previous.get(key);
        if (!prev) {
            return { kind: s.kind, contract: s.contract, symbol: s.symbol, amount: s.amount, status: "pending", at: ts };
        }
        if (prev.status === "done" && prev.amount === s.amount) {
            return { ...prev, at: ts };
        }
        // Amount changed or the step previously failed → retry with the new amount.
        return { ...prev, amount: s.amount, status: "pending", error: undefined, hash: undefined, at: ts };
    });
    for (const prev of existing.steps) {
        if (!planned.has(stepKey(prev)) && prev.status !== "skipped") {
            steps.push({ ...prev, status: "skipped", at: ts });
        }
    }
    return { ...existing, updatedAt: ts, steps };
}
/** Record the outcome of one step. Returns a new journal (never mutates). */
function markStep(journal, key, status, opts = {}) {
    const ts = (opts.now ?? new Date()).toISOString();
    let found = false;
    const steps = journal.steps.map(s => {
        if (stepKey(s) !== key)
            return s;
        found = true;
        return {
            ...s,
            status,
            hash: opts.hash ?? s.hash,
            error: opts.error,
            at: ts,
        };
    });
    if (!found)
        throw new Error(`no journal step for ${key}`);
    return { ...journal, updatedAt: ts, steps };
}
function journalProgress(journal) {
    const total = journal.steps.length;
    const done = journal.steps.filter(s => s.status === "done").length;
    const failed = journal.steps.filter(s => s.status === "failed").length;
    const open = journal.steps.filter(s => s.status === "pending" || s.status === "failed").length;
    return { done, total, failed, complete: total > 0 && open === 0 };
}
//# sourceMappingURL=legacy-migration.js.map