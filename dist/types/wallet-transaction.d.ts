import type { HdKey } from "./wallet-slip0010.js";
import type { SigVersion } from "./domain.js";
export interface SignedTx {
    /** Sender .sp address */
    from: string;
    /** Recipient .sp address */
    to: string;
    /** Transfer amount in micro-SPC */
    amount: bigint;
    /** Monotonically increasing nonce (per sender) */
    nonce: bigint;
    /** 64-byte ed25519 signature, lowercase hex */
    signature: string;
    /** 32-byte sender public key, lowercase hex */
    pubkey: string;
    /** Signature domain version: 1 legacy, 2 chain-bound, 3 hybrid PQ, 4 PQ-only. */
    sig_version?: 1 | 2 | 3 | 4;
    /** Address-registry algorithm ID for v3/v4 PQ envelopes (2–5). */
    alg?: number;
}
export interface SignOptions {
    /** Chain id bound into v2 preimages. Defaults to 0 (devnet). */
    chainId?: bigint;
    /** Signature domain version. Defaults to 1 (legacy) for compatibility. */
    version?: SigVersion;
}
/** The legacy (v1) bytes that are signed: from(15) + to(15) + amount(8 LE) + nonce(8 LE) */
export declare function signingBytes(from: string, to: string, amount: bigint, nonce: bigint): Uint8Array;
/** The v2 (chain-id domain-separated) bytes that are signed. */
export declare function signingBytesV2(chainId: bigint, from: string, to: string, amount: bigint, nonce: bigint): Uint8Array;
/** Sign a transfer and return a SignedTx. */
export declare function signTransaction(key: HdKey, from: string, to: string, amount: bigint, nonce: bigint, opts?: SignOptions): SignedTx;
/** Verify a SignedTx signature. Returns true if valid. */
export declare function verifyTransaction(tx: SignedTx, opts?: {
    chainId?: bigint;
}): boolean;
export interface SignedCallerAuth {
    caller_pubkey: string;
    caller_signature: string;
    caller_ts_ms: number;
    caller_nonce: number;
    /** Signature domain version the node must verify against. */
    caller_sig_version: SigVersion;
}
/**
 * Sign an authenticated RPC caller (see `RpcServer.verifySignedCallerAuth`).
 * Defaults to v2; pass `{ version: 1 }` during the migration window.
 */
export declare function signCallerAuth(key: HdKey, method: string, principal: bigint, nonce: number, opts?: SignOptions & {
    timestampMs?: number;
}): SignedCallerAuth;
export declare function toHex(bytes: Uint8Array): string;
export declare function fromHex(hex: string): Uint8Array;
export interface SignedContractCall {
    caller_pubkey: string;
    caller_signature: string;
    caller_ts_ms: number;
    caller_nonce: number;
}
/** Build the signing message string: "{contract_sp}|{method}|{args}|{timestamp_ms}|{nonce}" */
export declare function contractCallSigningMessage(contractSp: string, method: string, args: string, timestampMs: number, nonce: number): string;
/** Sign a contract call with an HdKey. Returns the auth params to attach to the RPC request. */
export declare function signContractCall(key: HdKey, contractSp: string, method: string, args: string, nonce: number): SignedContractCall;
/**
 * Sign a contract call using a string signing function (e.g. TriWallet signMessage).
 * The signFn receives the message string and returns a hex-encoded signature.
 */
export declare function signContractCallWithWallet(signFn: (message: string) => Promise<string>, pubkeyHex: string, contractSp: string, method: string, args: string, nonce: number): Promise<SignedContractCall>;
/**
 * Sign a transfer with an MPC signer. Returns the same `SignedTx` shape as the
 * single-key path, so node submission and callers are unchanged.
 */
export declare function signTransactionWithMpc(signer: import("./wallet-frost.js").MpcSigner, from: string, to: string, amount: bigint, nonce: bigint): Promise<SignedTx>;
/**
 * Sign a contract call with an MPC signer. The aggregate is a standard Ed25519
 * signature over the same `contract|method|args|ts|nonce` bytes the node
 * verifies for `callContract`.
 */
export declare function signContractCallWithMpc(signer: import("./wallet-frost.js").MpcSigner, contractSp: string, method: string, args: string, nonce: number): Promise<SignedContractCall>;
//# sourceMappingURL=wallet-transaction.d.ts.map