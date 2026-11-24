"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_SIGNERS = exports.MPC_STEP_UP_MODES = exports.MPC_SIGN_KINDS = exports.MpcError = exports.MPC_ERROR_STATUS = exports.MPC_ERROR_CODES = void 0;
exports.isMpcError = isMpcError;
exports.asMpcError = asMpcError;
exports.mpcFail = mpcFail;
exports.normalizeMpcErrorCode = normalizeMpcErrorCode;
// ── Errors ───────────────────────────────────────────────────────────────────
exports.MPC_ERROR_CODES = [
    // Envelope / binding
    "INVALID_ENVELOPE",
    "INVALID_THRESHOLD",
    "REQUEST_EXPIRED",
    "REQUEST_REPLAY",
    "REQUEST_IN_FLIGHT",
    "BINDING_MISMATCH",
    // Policy
    "POLICY_DENIED",
    "POLICY_NOT_FOUND",
    "AMOUNT_EXCEEDS_LIMIT",
    "DAILY_LIMIT_EXCEEDED",
    "DESTINATION_NOT_ALLOWED",
    "UNAUTHORIZED",
    // Sessions
    "SESSION_NOT_FOUND",
    "SESSION_EXPIRED",
    "SESSION_CONSUMED",
    "SESSION_NOT_APPROVED",
    "ALREADY_APPROVED",
    "INSUFFICIENT_SIGNERS",
    // Recovery
    "RECOVERY_NOT_FOUND",
    "RECOVERY_NOT_ELIGIBLE",
    "RECOVERY_COOLING",
    "RECOVERY_ALREADY_APPROVED",
    "RECOVERY_COMPLETED",
    // Rounds
    "ROUND_TIMEOUT",
    "ROUND_ABORTED",
    "SIGNER_REJECTED",
    "BAD_COMMITMENT",
    "BAD_PARTIAL",
    "AGGREGATION_FAILED",
    "SIGNATURE_INVALID",
    // Infrastructure
    "BACKEND_UNAVAILABLE",
    "UPSTREAM_UNAVAILABLE",
    "RATE_LIMITED",
    "INTERNAL",
];
const ERROR_SET = new Set(exports.MPC_ERROR_CODES);
/** HTTP status the coordinator uses for each code (client-side mirror). */
exports.MPC_ERROR_STATUS = {
    INVALID_ENVELOPE: 400,
    INVALID_THRESHOLD: 400,
    REQUEST_EXPIRED: 410,
    REQUEST_REPLAY: 409,
    REQUEST_IN_FLIGHT: 409,
    BINDING_MISMATCH: 400,
    POLICY_DENIED: 403,
    POLICY_NOT_FOUND: 403,
    AMOUNT_EXCEEDS_LIMIT: 403,
    DAILY_LIMIT_EXCEEDED: 403,
    DESTINATION_NOT_ALLOWED: 403,
    UNAUTHORIZED: 401,
    SESSION_NOT_FOUND: 404,
    SESSION_EXPIRED: 410,
    SESSION_CONSUMED: 409,
    SESSION_NOT_APPROVED: 403,
    ALREADY_APPROVED: 409,
    INSUFFICIENT_SIGNERS: 409,
    RECOVERY_NOT_FOUND: 404,
    RECOVERY_NOT_ELIGIBLE: 403,
    RECOVERY_COOLING: 403,
    RECOVERY_ALREADY_APPROVED: 409,
    RECOVERY_COMPLETED: 410,
    ROUND_TIMEOUT: 504,
    ROUND_ABORTED: 409,
    SIGNER_REJECTED: 403,
    BAD_COMMITMENT: 400,
    BAD_PARTIAL: 400,
    AGGREGATION_FAILED: 500,
    SIGNATURE_INVALID: 500,
    BACKEND_UNAVAILABLE: 503,
    UPSTREAM_UNAVAILABLE: 503,
    RATE_LIMITED: 429,
    INTERNAL: 500,
};
class MpcError extends Error {
    code;
    detail;
    constructor(code, message, detail) {
        super(message);
        this.name = "MpcError";
        this.code = code;
        this.detail = detail;
    }
    get status() {
        return exports.MPC_ERROR_STATUS[this.code] ?? 500;
    }
    toJSON() {
        return this.detail === undefined
            ? { code: this.code, message: this.message }
            : { code: this.code, message: this.message, detail: this.detail };
    }
}
exports.MpcError = MpcError;
function isMpcError(value) {
    return value instanceof MpcError;
}
/** Normalise an unknown thrown value into an `MpcError` (never leaks a raw Error). */
function asMpcError(value) {
    if (value instanceof MpcError)
        return value;
    if (value instanceof Error)
        return new MpcError("INTERNAL", value.message);
    return new MpcError("INTERNAL", String(value));
}
/** Fail closed with a typed code. */
function mpcFail(code, message, detail) {
    throw new MpcError(code, message, detail);
}
/** Coerce an arbitrary server code into the known vocabulary. */
function normalizeMpcErrorCode(raw) {
    return typeof raw === "string" && ERROR_SET.has(raw) ? raw : "INTERNAL";
}
// ── Domain types (mirror `services/mpc/proto/envelope.ts`) ───────────────────
exports.MPC_SIGN_KINDS = [
    "transfer",
    "token_transfer",
    "contract_call",
    "treasury_exec",
];
exports.MPC_STEP_UP_MODES = ["none", "biometric", "quorum"];
exports.MAX_SIGNERS = 32;
//# sourceMappingURL=mpc-types.js.map