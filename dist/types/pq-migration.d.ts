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
import { contractCallMessage, tokenTransferArgs, type StepStatus, type TokenHolding } from "./legacy-migration.js";
/** 44 Base58 chars + ".sp". */
export declare const V3_FULL_LEN = 47;
export interface PqMigrationInput {
    /** Existing v1 (15) or v2 (25) address that holds the funds. */
    source: string;
    /** New v3 (47) address derived from the same mnemonic. */
    target: string;
    /** Spendable native balance in μSPC (decimal string). */
    nativeAvailable: string;
    /** Native balance locked as stake in μSPC (reported, not moved). */
    nativeStaked?: string;
    tokens?: TokenHolding[];
    /** Fee in basis points; pass 0 on a zero-fee chain. */
    feeBp?: number;
}
export type PqStepKind = "native" | "token";
export interface PqMigrationStep {
    kind: PqStepKind;
    label: string;
    contract?: string;
    symbol?: string;
    /** Raw amount to move (μSPC for native, token units for tokens). */
    amount: string;
}
export interface PqMigrationPlan {
    source: string;
    target: string;
    feeBp: number;
    steps: PqMigrationStep[];
    /** Reasons a move cannot be planned at all (never silently dropped). */
    blocked: string[];
    /** State this tool cannot move; surfaced for the operator. */
    warnings: string[];
}
/**
 * Build an ordered PQ migration plan. Pure: no I/O, safe to snapshot in tests.
 */
export declare function planPqMigration(input: PqMigrationInput): PqMigrationPlan;
/** Args string the SRC-20 `transfer` entrypoint parses: `"{to}|{raw}"`. */
export { contractCallMessage, tokenTransferArgs };
export interface PqJournalStep {
    kind: PqStepKind;
    contract?: string;
    symbol?: string;
    amount: string;
    status: StepStatus;
    hash?: string;
    error?: string;
    at?: string;
}
export interface PqMigrationJournal {
    version: 1;
    source: string;
    target: string;
    chainId: string;
    startedAt: string;
    updatedAt: string;
    steps: PqJournalStep[];
}
/** Stable identity of a step across re-plans. */
export declare function pqStepKey(step: {
    kind: PqStepKind;
    contract?: string;
}): string;
export declare function newPqJournal(plan: PqMigrationPlan, chainId: bigint | string | number, now?: Date): PqMigrationJournal;
/**
 * Merge a fresh plan into an existing journal. Refuses a mismatched source or
 * target; keeps `done` steps with an unchanged amount (idempotent resume);
 * resets changed/failed steps to `pending`; marks vanished steps `skipped`.
 */
export declare function resumePqJournal(existing: PqMigrationJournal, plan: PqMigrationPlan, now?: Date): PqMigrationJournal;
/** Record the outcome of one step. Returns a new journal (never mutates). */
export declare function markPqStep(journal: PqMigrationJournal, key: string, status: StepStatus, opts?: {
    hash?: string;
    error?: string;
    now?: Date;
}): PqMigrationJournal;
export declare function pqJournalProgress(journal: PqMigrationJournal): {
    done: number;
    total: number;
    failed: number;
    complete: boolean;
};
//# sourceMappingURL=pq-migration.d.ts.map