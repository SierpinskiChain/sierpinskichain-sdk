"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MpcClient = void 0;
/**
 * Coordinator transport + client-side session book (MPC.md §7.3).
 *
 * The client never holds authority the coordinator trusts: it builds and binds
 * the envelope locally, then sends it. The coordinator re-derives the binding
 * and every signer re-checks it, so this client only needs to be *honest about
 * what it asked for*, not authoritative.
 *
 * Session tokens are in-memory only — never `localStorage` — and are dropped on
 * `closeSession()`.
 */
const mpc_envelope_js_1 = require("./mpc-envelope.js");
const mpc_bytes_js_1 = require("./mpc-bytes.js");
const mpc_types_js_1 = require("./mpc-types.js");
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_SESSION_TTL_MS = 15 * 60_000;
const SIGNATURE_BYTES = 64;
class MpcClient {
    #url;
    #token;
    #fetch;
    #timeoutMs;
    #now;
    #deviceAttestation;
    #sessionTtlMs;
    #session = null;
    constructor(config) {
        if (!config.coordinatorUrl)
            (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "coordinatorUrl is required");
        if (!config.authToken)
            (0, mpc_types_js_1.mpcFail)("UNAUTHORIZED", "authToken is required");
        this.#url = config.coordinatorUrl.replace(/\/+$/, "");
        this.#token = config.authToken;
        this.#fetch = config.fetchImpl ?? fetch;
        this.#timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        this.#now = config.now ?? (() => Date.now());
        this.#deviceAttestation = config.deviceAttestation ?? "webauthn";
        this.#sessionTtlMs = config.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
    }
    /** The live session, or `null` when closed/expired. */
    get session() {
        if (this.#session && this.#session.expiresAtMs <= this.#now()) {
            this.#session = null;
        }
        return this.#session;
    }
    /** Open an in-memory session. The token is never persisted. */
    openSession(opts = {}) {
        const session = {
            token: (0, mpc_bytes_js_1.bytesToBase64Url)((0, mpc_bytes_js_1.randomBytes)(32)),
            expiresAtMs: this.#now() + (opts.ttlMs ?? this.#sessionTtlMs),
            autoApprove: opts.autoApprove ?? true,
            stepUp: opts.stepUp ?? "none",
            deviceAttestation: opts.deviceAttestation ?? this.#deviceAttestation,
        };
        this.#session = session;
        return { ...session };
    }
    /** Drop the token. Best-effort: JS strings cannot be wiped in place. */
    closeSession() {
        this.#session = null;
    }
    /**
     * Run the local approval step (biometric / passcode). This is a *device-side*
     * gate that unwraps the client share; it does not by itself grant server
     * authority, which the coordinator's policy still decides.
     */
    async requestStepUp(mode = "biometric", handler) {
        if (mode === "none")
            return;
        if (!handler) {
            (0, mpc_types_js_1.mpcFail)("SESSION_NOT_APPROVED", `step-up '${mode}' requires an approval handler`);
        }
        try {
            await handler(mode);
        }
        catch (err) {
            if (err instanceof mpc_types_js_1.MpcError)
                throw err;
            (0, mpc_types_js_1.mpcFail)("SESSION_NOT_APPROVED", "step-up was not completed", String(err));
        }
        if (this.#session)
            this.#session.stepUp = mode;
    }
    /** Sign one envelope. `request_id` is the idempotency key. */
    async sign(request, auth, opts = {}) {
        (0, mpc_envelope_js_1.assertClientBinding)(request);
        const expectedHash = (0, mpc_envelope_js_1.computeBindingHash)(request);
        const withSession = { ...request };
        if (!withSession.session && this.session) {
            withSession.session = {
                session_token: this.#session.token,
                auto_approve: this.#session.autoApprove,
                step_up: this.#session.stepUp,
                device_attestation: this.#session.deviceAttestation,
            };
        }
        const body = {
            request: withSession,
            auth: authBody(auth),
        };
        const res = await this.#post("/v1/sign", body, request.request_id, opts.signal);
        if (res.account !== request.account) {
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "coordinator signed a different account");
        }
        if (res.tx_hash !== expectedHash) {
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "coordinator returned a signature for a different binding");
        }
        if (typeof res.signature !== "string" || (0, mpc_bytes_js_1.base64ToBytes)(res.signature).length !== SIGNATURE_BYTES) {
            (0, mpc_types_js_1.mpcFail)("SIGNATURE_INVALID", "coordinator returned a malformed signature");
        }
        return res;
    }
    /** Coordinator liveness + which FROST backend it is using. */
    async health() {
        const res = await this.#get("/v1/health");
        return {
            ok: res.ok === true,
            backend: typeof res.backend === "string" ? res.backend : "unknown",
        };
    }
    // ── Transport ──────────────────────────────────────────────────────────────
    async #post(path, body, idempotencyKey, signal) {
        const raw = await this.#request(path, {
            method: "POST",
            body: JSON.stringify(body),
            idempotencyKey,
            signal,
        });
        return raw;
    }
    async #get(path) {
        return this.#request(path, { method: "GET" });
    }
    async #request(path, opts) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
        const forwardAbort = () => controller.abort();
        if (opts.signal) {
            if (opts.signal.aborted)
                controller.abort();
            else
                opts.signal.addEventListener("abort", forwardAbort, { once: true });
        }
        const headers = {
            authorization: `Bearer ${this.#token}`,
        };
        if (opts.body !== undefined)
            headers["content-type"] = "application/json";
        if (opts.idempotencyKey)
            headers["idempotency-key"] = opts.idempotencyKey;
        try {
            const res = await this.#fetch(`${this.#url}${path}`, {
                method: opts.method,
                headers,
                ...(opts.body !== undefined ? { body: opts.body } : {}),
                signal: controller.signal,
            });
            const json = (await res.json().catch(() => null));
            if (!res.ok)
                throw errorFromResponse(json, res.status);
            if (!json || typeof json !== "object") {
                (0, mpc_types_js_1.mpcFail)("INTERNAL", "coordinator returned a non-object response");
            }
            return json;
        }
        catch (err) {
            if (err instanceof mpc_types_js_1.MpcError)
                throw err;
            if (isAbortError(err)) {
                return (0, mpc_types_js_1.mpcFail)("ROUND_TIMEOUT", "coordinator request timed out");
            }
            return (0, mpc_types_js_1.mpcFail)("UPSTREAM_UNAVAILABLE", "coordinator is unreachable", String(err));
        }
        finally {
            clearTimeout(timer);
            opts.signal?.removeEventListener("abort", forwardAbort);
        }
    }
}
exports.MpcClient = MpcClient;
// ── Helpers ──────────────────────────────────────────────────────────────────
function authBody(auth) {
    const out = {
        role: auth.role ?? 0,
        dapp_origin: auth.dappOrigin,
    };
    if (auth.allowlistProof)
        out.allowlist_proof = auth.allowlistProof;
    if (auth.allowlistIndex !== undefined)
        out.allowlist_index = auth.allowlistIndex;
    return out;
}
function errorFromResponse(json, status) {
    const raw = json?.error;
    let code = (0, mpc_types_js_1.normalizeMpcErrorCode)(raw?.code);
    if (code === "INTERNAL" && status === 401)
        code = "UNAUTHORIZED";
    const message = typeof raw?.message === "string" ? raw.message : `coordinator returned HTTP ${status}`;
    const detail = typeof raw?.detail === "string" ? raw.detail : undefined;
    return new mpc_types_js_1.MpcError(code, message, detail);
}
function isAbortError(err) {
    return ((typeof DOMException !== "undefined" && err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError"));
}
//# sourceMappingURL=mpc-client.js.map