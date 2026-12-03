import type { HdKey } from "./wallet-slip0010.js";
import { type PqSigVersion } from "./domain.js";
/** Address-registry algorithm IDs (consensus-critical). */
export declare const PQ_ALG: {
    readonly ed25519: 1;
    readonly mldsa65: 2;
    readonly mldsa87: 3;
    readonly hybridEd25519Mldsa65: 4;
    readonly hybridEd25519Mldsa87: 5;
};
export type PqAlg = (typeof PQ_ALG)[keyof typeof PQ_ALG];
/** v3 address body: 44 Base58 chars + ".sp" = 47. */
export declare const V3_ADDRESS_LEN = 44;
export declare const V3_FULL_LEN: number;
/**
 * v3 address: `Base58(Blake3("sierpinski-address-v3" ‖ alg ‖ u16le(len(pk)) ‖ pk)[0..32])`
 * left-padded with `'1'` to 44 chars, plus `.sp`.
 */
export declare function addressV3(alg: number, pk: Uint8Array): string;
/** True when `addr` is a 47-char v3 `.sp` address. */
export declare function isV3Address(addr: string): boolean;
export interface PqAccount {
    /** v3 `.sp` address for this key under `alg`. */
    address: string;
    /** Address-registry algorithm id the address commits to. */
    alg: PqAlg;
}
/**
 * Derive the v3 address for an Ed25519 HD key. `hybrid` (default) commits to
 * Ed25519‖ML-DSA; `pq-only` commits to the ML-DSA key alone (post-sunset).
 */
export declare function pqAccountAddress(key: HdKey, opts?: {
    mode?: "hybrid" | "pq-only";
    alg?: "mldsa65" | "mldsa87";
}): PqAccount;
export interface PqKey {
    alg: "mldsa65" | "mldsa87";
    seed: Uint8Array;
    publicKey: Uint8Array;
    secretKey: Uint8Array;
}
/**
 * Deterministically derive an ML-DSA key from an Ed25519 HD key.
 * `info` is the algorithm name so the two parameter sets never share a seed.
 */
export declare function derivePqKey(key: HdKey, alg?: "mldsa65" | "mldsa87"): PqKey;
/** Deterministic ML-DSA signature (matches Zig `signer(null)`). */
export declare function pqSign(alg: "mldsa65" | "mldsa87", msg: Uint8Array, secretKey: Uint8Array): Uint8Array;
export declare function pqVerify(alg: "mldsa65" | "mldsa87", sig: Uint8Array, msg: Uint8Array, pk: Uint8Array): boolean;
export interface PqSignedTx {
    from: string;
    to: string;
    amount: bigint;
    nonce: bigint;
    /** Concatenated signature: `ed25519‖mldsa` for hybrid, `mldsa` for PQ-only. */
    signature: string;
    /** Concatenated public key, matching the signature layout. */
    pubkey: string;
    sig_version: PqSigVersion;
    /** Address-registry algorithm ID carried in the envelope. */
    alg: PqAlg;
}
export interface PqSignOptions {
    chainId?: bigint;
    /** `hybrid` (default) protects against a break of either scheme. */
    mode?: "hybrid" | "pq-only";
    /** Defaults to ML-DSA-65, the user-transaction parameter set. */
    alg?: "mldsa65" | "mldsa87";
}
export interface PqSignedContractCall {
    caller_pubkey: string;
    caller_signature: string;
    caller_ts_ms: number;
    caller_nonce: number;
    /** Address-registry algorithm id carried in the envelope. */
    caller_alg: PqAlg;
    /** Envelope version: 3 hybrid, 4 PQ-only. */
    caller_sig_version: number;
}
/**
 * Sign a contract call with a PQ envelope. The node verifies the same UTF-8
 * message as the Ed25519 path: `{contract_sp}|{method}|{args}|{ts}|{nonce}`.
 *
 * A v1/v2 caller can only use `hybrid` (it binds the Ed25519 half); `pq-only`
 * requires the caller address to be v3.
 */
export declare function signContractCallPq(key: HdKey, contractSp: string, method: string, args: string, nonce: number, opts?: PqSignOptions & {
    timestampMs?: number;
}): PqSignedContractCall;
/**
 * Sign a native transfer with a post-quantum envelope and return it in the
 * shape `sendTransaction` expects (fields are hex-encoded strings).
 */
export declare function signTransferPq(key: HdKey, from: string, to: string, amount: bigint, nonce: bigint, opts?: PqSignOptions): PqSignedTx;
/**
 * Verify a v3/v4 transfer envelope exactly as a node does. Useful for wallet
 * self-checks and for tests.
 */
export declare function verifyTransferPq(tx: PqSignedTx, chainId?: bigint): boolean;
//# sourceMappingURL=wallet-pq.d.ts.map