/**
 * MPC types and typed errors — mirrors `services/mpc/proto/errors.ts`.
 *
 * The coordinator returns a **stable code** on every failure, so wallets and
 * banking apps branch on `MpcError.code` instead of matching strings. Keeping
 * this list byte-identical to the service is what makes the SDK's error
 * handling meaningful: an unknown code from a newer coordinator is treated as
 * `INTERNAL` rather than guessed at.
 *
 * Design: MPC.md §7.3 and §9.
 */
export declare const MPC_ERROR_CODES: readonly ["INVALID_ENVELOPE", "INVALID_THRESHOLD", "REQUEST_EXPIRED", "REQUEST_REPLAY", "REQUEST_IN_FLIGHT", "BINDING_MISMATCH", "POLICY_DENIED", "POLICY_NOT_FOUND", "AMOUNT_EXCEEDS_LIMIT", "DAILY_LIMIT_EXCEEDED", "DESTINATION_NOT_ALLOWED", "UNAUTHORIZED", "SESSION_NOT_FOUND", "SESSION_EXPIRED", "SESSION_CONSUMED", "SESSION_NOT_APPROVED", "ALREADY_APPROVED", "INSUFFICIENT_SIGNERS", "RECOVERY_NOT_FOUND", "RECOVERY_NOT_ELIGIBLE", "RECOVERY_COOLING", "RECOVERY_ALREADY_APPROVED", "RECOVERY_COMPLETED", "ROUND_TIMEOUT", "ROUND_ABORTED", "SIGNER_REJECTED", "BAD_COMMITMENT", "BAD_PARTIAL", "AGGREGATION_FAILED", "SIGNATURE_INVALID", "BACKEND_UNAVAILABLE", "UPSTREAM_UNAVAILABLE", "RATE_LIMITED", "INTERNAL"];
export type MpcErrorCode = (typeof MPC_ERROR_CODES)[number];
/** HTTP status the coordinator uses for each code (client-side mirror). */
export declare const MPC_ERROR_STATUS: Record<MpcErrorCode, number>;
export declare class MpcError extends Error {
    readonly code: MpcErrorCode;
    readonly detail?: string;
    constructor(code: MpcErrorCode, message: string, detail?: string);
    get status(): number;
    toJSON(): {
        code: MpcErrorCode;
        message: string;
        detail?: string;
    };
}
export declare function isMpcError(value: unknown): value is MpcError;
/** Normalise an unknown thrown value into an `MpcError` (never leaks a raw Error). */
export declare function asMpcError(value: unknown): MpcError;
/** Fail closed with a typed code. */
export declare function mpcFail(code: MpcErrorCode, message: string, detail?: string): never;
/** Coerce an arbitrary server code into the known vocabulary. */
export declare function normalizeMpcErrorCode(raw: unknown): MpcErrorCode;
export declare const MPC_SIGN_KINDS: readonly ["transfer", "token_transfer", "contract_call", "treasury_exec"];
export type SignKind = (typeof MPC_SIGN_KINDS)[number];
export declare const MPC_STEP_UP_MODES: readonly ["none", "biometric", "quorum"];
export type StepUpMode = (typeof MPC_STEP_UP_MODES)[number];
export declare const MAX_SIGNERS = 32;
export interface TransferPayload {
    chain_id: string;
    from: string;
    to: string;
    amount: string;
    nonce: string;
}
export interface TokenTransferPayload {
    chain_id: string;
    from: string;
    token_symbol: string;
    to: string;
    amount: string;
    nonce: string;
}
export interface ContractCallPayload {
    chain_id: string;
    contract_sp: string;
    method: string;
    args: string;
    principal: string;
    timestamp_ms: string;
    nonce: string;
}
export interface TreasuryExecPayload {
    chain_id: string;
    account_id: string;
    tx_id: string;
    proposal_type: number;
    data?: string;
}
export type SignPayload = TransferPayload | TokenTransferPayload | ContractCallPayload | TreasuryExecPayload;
export interface SignBinding {
    /** `blake3(preimage)` — the coordinator recomputes and never trusts it. */
    tx_hash: string;
    nonce: string;
    expires_at_ms: number;
}
export interface SessionClaim {
    session_token: string;
    auto_approve: boolean;
    step_up: StepUpMode;
    device_attestation: string;
}
export interface RequestThreshold {
    t: number;
    n: number;
}
export interface SignRequestEnvelope {
    request_id: string;
    account: string;
    kind: SignKind;
    binding: SignBinding;
    purpose: string;
    dapp_origin: string;
    policy_id: string;
    payload: SignPayload;
    session?: SessionClaim;
    threshold?: RequestThreshold;
    rounds?: {
        signers: string[];
    };
}
export interface SignResult {
    request_id: string;
    account: string;
    tx_hash: string;
    /** 64-byte Ed25519 aggregate, base64. */
    signature: string;
    session_id: string;
    auto_approved: boolean;
    requested_at_ms: number;
    completed_at_ms: number;
}
/** How a wallet account is controlled. */
export type AccountKind = "local" | "threshold_key";
export interface MpcAccount {
    /** `.sp` address derived from the group public key. */
    account: string;
    /** 32-byte FROST group public key, lowercase hex. */
    groupPubkeyHex: string;
    /** On-chain policy this account signs under (`group:<id>` or an alias). */
    policyId: string;
    /** Default confirmation mode shown in the UI. */
    stepUp: StepUpMode;
    accountKind: "threshold_key";
}
export interface MpcSession {
    /** Opaque bearer token handed to the coordinator. Never persisted. */
    token: string;
    expiresAtMs: number;
    autoApprove: boolean;
    stepUp: StepUpMode;
    deviceAttestation: string;
}
//# sourceMappingURL=mpc-types.d.ts.map