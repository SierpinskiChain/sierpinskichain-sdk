import { type ShareBackupMeta } from "./mpc-backup.js";
import type { MpcClient } from "./mpc-client.js";
import { type AccountKind, type SignRequestEnvelope, type SignResult } from "./mpc-types.js";
import type { SealedClientShare } from "./mpc-webauthn.js";
import { type SignedContractCall, type SignedTx } from "./wallet-transaction.js";
export interface Signer {
    readonly pubkeyHex: string;
    readonly address: string;
    readonly accountKind: AccountKind;
    signTransaction(from: string, to: string, amount: bigint, nonce: bigint): Promise<SignedTx>;
    signMessage(message: Uint8Array): Promise<Uint8Array>;
    signContractCall(contractSp: string, method: string, args: string, nonce: number): Promise<SignedContractCall>;
}
/**
 * Audited FROST implementation for the device share. Any implementation must
 * produce RFC 9591 partial signatures; the coordinator aggregates them with the
 * group key. Test doubles belong in tests only.
 */
export interface FrostDeviceBackend {
    readonly kind: string;
    /** Round 1: a nonce commitment for this signing session. */
    commit(sessionId: string, preimage: Uint8Array): Promise<Uint8Array>;
    /** Round 2: this share's partial signature over `preimage`. */
    sign(sessionId: string, preimage: Uint8Array, commitments: Uint8Array[]): Promise<Uint8Array>;
    /** Optional direct message signing (used by `signMessage`). */
    signMessage?(message: Uint8Array): Promise<Uint8Array>;
}
/** Fail-closed backend used when no audited FROST implementation is present. */
export declare class UnavailableDeviceBackend implements FrostDeviceBackend {
    readonly kind = "unavailable";
    commit(_sessionId?: string, _preimage?: Uint8Array): Promise<Uint8Array>;
    sign(_sessionId?: string, _preimage?: Uint8Array, _commitments?: Uint8Array[]): Promise<Uint8Array>;
}
export interface MpcSignerConfig {
    /** `.sp` account controlled by the group key. */
    account: string;
    /** 32-byte FROST group public key, hex. */
    groupPubkeyHex: string;
    /** On-chain policy id (`group:<id>` or an alias). */
    policyId: string;
    client: MpcClient;
    chainId?: bigint;
    /** Bound dApp origin presented to policy. */
    dappOrigin?: string;
    role?: number;
    purpose?: string;
    /** Audited device FROST backend. Required only for round participation. */
    device?: FrostDeviceBackend;
    now?: () => number;
    requestTtlMs?: number;
}
export declare class MpcSigner implements Signer {
    #private;
    readonly accountKind: "threshold_key";
    constructor(cfg: MpcSignerConfig);
    get pubkeyHex(): string;
    get address(): string;
    /** Round 1 participation for a client-held share. */
    signRound1(preimage: Uint8Array, sessionId?: string): Promise<Uint8Array>;
    /** Round 2 participation for a client-held share. */
    signRound2(preimage: Uint8Array, commitments: Uint8Array[], sessionId?: string): Promise<Uint8Array>;
    signTransaction(from: string, to: string, amount: bigint, nonce: bigint): Promise<SignedTx>;
    signContractCall(contractSp: string, method: string, args: string, nonce: number): Promise<SignedContractCall>;
    signMessage(message: Uint8Array): Promise<Uint8Array>;
    /** Sign a fully-built envelope (advanced; most callers use the methods above). */
    signEnvelope(request: SignRequestEnvelope): Promise<SignResult>;
}
/** Build an MPC signer. The client owns the session/token lifecycle. */
export declare function createMpcSigner(cfg: MpcSignerConfig): MpcSigner;
/**
 * Seal the client share for storage. The wrapping key comes from
 * `derivePrfWrapKey` / `derivePasscodeKey`; the PRF salt and credential id are
 * public and stored alongside.
 */
export declare function sealClientShare(share: Uint8Array, key: CryptoKey, meta: ShareBackupMeta, prfSalt: Uint8Array, credentialId: Uint8Array): Promise<SealedClientShare>;
//# sourceMappingURL=wallet-frost.d.ts.map