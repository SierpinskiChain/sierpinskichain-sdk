import { type MpcSession, type SignRequestEnvelope, type SignResult, type StepUpMode } from "./mpc-types.js";
export interface MpcClientConfig {
    /** Coordinator base URL, e.g. `https://mpc.bank.example`. */
    coordinatorUrl: string;
    /** Bearer token issued by the bank/IdP for this device. */
    authToken: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    now?: () => number;
    deviceAttestation?: string;
    /** Default session lifetime (15 minutes). */
    sessionTtlMs?: number;
}
export interface MpcCallerAuth {
    /** Role presented to the policy engine (`required_role`). */
    role?: number;
    /** dApp origin; the coordinator hashes this for the bound-origin check. */
    dappOrigin: string;
    /** Optional Merkle allowlist proof material. */
    allowlistProof?: string[];
    allowlistIndex?: number;
}
export interface OpenSessionOptions {
    /** Ask the coordinator to auto-approve inside the session (policy decides). */
    autoApprove?: boolean;
    stepUp?: StepUpMode;
    ttlMs?: number;
    deviceAttestation?: string;
}
export type StepUpHandler = (mode: StepUpMode) => Promise<void> | void;
export interface SignCallOptions {
    signal?: AbortSignal;
}
export interface CoordinatorHealth {
    ok: boolean;
    backend: string;
}
export declare class MpcClient {
    #private;
    constructor(config: MpcClientConfig);
    /** The live session, or `null` when closed/expired. */
    get session(): MpcSession | null;
    /** Open an in-memory session. The token is never persisted. */
    openSession(opts?: OpenSessionOptions): MpcSession;
    /** Drop the token. Best-effort: JS strings cannot be wiped in place. */
    closeSession(): void;
    /**
     * Run the local approval step (biometric / passcode). This is a *device-side*
     * gate that unwraps the client share; it does not by itself grant server
     * authority, which the coordinator's policy still decides.
     */
    requestStepUp(mode?: StepUpMode, handler?: StepUpHandler): Promise<void>;
    /** Sign one envelope. `request_id` is the idempotency key. */
    sign(request: SignRequestEnvelope, auth: MpcCallerAuth, opts?: SignCallOptions): Promise<SignResult>;
    /** Coordinator liveness + which FROST backend it is using. */
    health(): Promise<CoordinatorHealth>;
}
//# sourceMappingURL=mpc-client.d.ts.map