export declare const V1_ADDRESS_LEN = 15;
export declare const V2_FULL_LEN = 25;
/** `state_machine.TRANSFER_FEE_BP`: 0.1% charged on top of the amount. */
export declare const DEFAULT_FEE_BP = 10;
export interface TokenHolding {
    /** Contract `.sp` address (v1-width, e.g. `5XfdVY7rNu7a.sp`). */
    contract: string;
    symbol: string;
    /** Raw balance in the token's smallest unit (decimal string). */
    raw: string;
}
export interface MigrationInput {
    v1: string;
    v2: string;
    /** Spendable native balance in μSPC (decimal string). */
    nativeAvailable: string;
    /** Native balance locked as stake in μSPC (reported, not moved). */
    nativeStaked?: string;
    tokens?: TokenHolding[];
    /** Fee in basis points; pass 0 on a zero-fee chain. */
    feeBp?: number;
}
export type StepKind = "native" | "token";
export interface MigrationStep {
    kind: StepKind;
    /** Human-readable label for logs. */
    label: string;
    contract?: string;
    symbol?: string;
    /** Raw amount to move (μSPC for native, token units for tokens). */
    amount: string;
}
export interface MigrationPlan {
    v1: string;
    v2: string;
    feeBp: number;
    steps: MigrationStep[];
    /** Reasons a move cannot be planned at all (never silently dropped). */
    blocked: string[];
    /** State that this tool cannot move; surfaced for the operator. */
    warnings: string[];
}
/** Largest amount that leaves `amount + fee <= raw` with `fee = floor(amount * bp / 10000)`. */
export declare function amountAfterFee(raw: bigint, feeBp?: number): bigint;
/** `transferFee` exactly as the state machine computes it. */
export declare function transferFee(amount: bigint, feeBp?: number): bigint;
/**
 * Build an ordered plan. Pure: no I/O, so it is safe to run offline and to
 * snapshot in tests.
 */
export declare function planMigration(input: MigrationInput): MigrationPlan;
/** Args string the SRC-20 `transfer` entrypoint parses: `"{to}|{raw}"`. */
export declare function tokenTransferArgs(v2: string, raw: string): string;
/**
 * Message verified by `RpcServer.verifyContractCallerAuth`:
 * the raw UTF-8 string `"{contract}|{method}|{args}|{ts_ms}|{nonce}"`.
 * Note: no domain tag and no hash — sign these exact bytes.
 */
export declare function contractCallMessage(contract: string, method: string, args: string, timestampMs: number, nonce: number): Uint8Array;
/** Chain-id bound preimage for the native self-transfer (v2 signature domain). */
export declare function nativeMigrationPreimage(chainId: bigint, v1: string, v2: string, amount: bigint, nonce: bigint): Uint8Array;
export type StepStatus = "pending" | "done" | "skipped" | "failed";
export interface JournalStep {
    kind: StepKind;
    contract?: string;
    symbol?: string;
    amount: string;
    status: StepStatus;
    /** Transaction hash / contract-call hash once done. */
    hash?: string;
    error?: string;
    /** ISO timestamp of the last state change. */
    at?: string;
}
export interface MigrationJournal {
    version: 1;
    v1: string;
    v2: string;
    chainId: string;
    startedAt: string;
    updatedAt: string;
    steps: JournalStep[];
}
/** Stable identity of a step across re-plans (amounts may change on re-deposit). */
export declare function stepKey(step: {
    kind: StepKind;
    contract?: string;
}): string;
export declare function newJournal(plan: MigrationPlan, chainId: bigint | string | number, now?: Date): MigrationJournal;
/**
 * Merge a fresh plan into an existing journal.
 *
 * - Refuses to reuse a journal for a different source or target address.
 * - A step already `done` with the same amount keeps its hash (idempotent
 *   resume). If the on-chain amount changed (new deposits), the step resets to
 *   `pending` with the new amount so the difference is moved.
 * - Steps that no longer appear in the plan are marked `skipped`.
 */
export declare function resumeJournal(existing: MigrationJournal, plan: MigrationPlan, now?: Date): MigrationJournal;
/** Record the outcome of one step. Returns a new journal (never mutates). */
export declare function markStep(journal: MigrationJournal, key: string, status: StepStatus, opts?: {
    hash?: string;
    error?: string;
    now?: Date;
}): MigrationJournal;
export declare function journalProgress(journal: MigrationJournal): {
    done: number;
    total: number;
    failed: number;
    complete: boolean;
};
//# sourceMappingURL=legacy-migration.d.ts.map