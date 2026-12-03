export declare const SIG_VERSION_LEGACY: 1;
export declare const SIG_VERSION_V2: 2;
export type SigVersion = typeof SIG_VERSION_LEGACY | typeof SIG_VERSION_V2;
/** Fixed domain prefix for every v2 preimage (ASCII, 6 bytes). */
export declare const DOMAIN_PREFIX = "SPC/v2";
export declare const DomainTag: {
    readonly transfer: 1;
    readonly callerAuth: 2;
    readonly mpcThreshold: 3;
    readonly oraclePrice: 4;
    readonly oracleReserve: 5;
    readonly auditTip: 6;
    readonly btcWithdraw: 7;
    readonly storagePor: 8;
    readonly tokenTransfer: 9;
    readonly blockProposal: 10;
};
/** v2 native transfer preimage. */
export declare function transferPreimage(chainId: bigint, from: string, to: string, amount: bigint, nonce: bigint): Uint8Array;
/** v2 token transfer preimage (binds the sender, unlike the legacy string). */
export declare function tokenTransferPreimage(chainId: bigint, from: string, tokenSymbol: string, to: string, amount: bigint, nonce: bigint): Uint8Array;
/** v2 caller-auth preimage. */
export declare function callerAuthPreimage(chainId: bigint, method: string, principal: bigint, timestampMs: number | bigint, nonce: bigint): Uint8Array;
/**
 * v2 MPC threshold-execution preimage (mirrors `domain.zig`
 * `mpcThresholdPreimage`): header || account_id || tx_id || type || data.
 */
export declare function mpcThresholdPreimage(chainId: bigint, accountId: bigint, txId: bigint, proposalType: number, data: Uint8Array): Uint8Array;
/**
 * Legacy v1 caller-auth bytes: BLAKE3(method)[0..8] || principal_le8 ||
 * timestamp_ms_le8 || nonce_le8. Kept for the migration window.
 */
export declare function callerAuthSigningBytesLegacy(method: string, principal: bigint, timestampMs: number | bigint, nonce: bigint): Uint8Array;
/**
 * Derive the principal id from a public key: BLAKE3(pubkey)[0..8] as a
 * little-endian u64. Mirrors `trust_sync.issuerIdFromPublicKey`.
 */
export declare function issuerIdFromPublicKey(pubkey: Uint8Array): bigint;
export declare const SIG_VERSION_V3: 3;
export declare const SIG_VERSION_V4: 4;
export type PqSigVersion = typeof SIG_VERSION_V3 | typeof SIG_VERSION_V4;
/** Domain prefix for every v3 preimage (ASCII, 6 bytes). */
export declare const DOMAIN_PREFIX_V3 = "SPC/v3";
/** v3 native transfer preimage: `"SPC/v3" || tag || chain_id || alg || ...`. */
export declare function transferPreimageV3(chainId: bigint, from: string, to: string, amount: bigint, nonce: bigint, alg: number): Uint8Array;
/** v3 token-transfer preimage. */
export declare function tokenTransferPreimageV3(chainId: bigint, from: string, tokenSymbol: string, to: string, amount: bigint, nonce: bigint, alg: number): Uint8Array;
/** v3 caller-auth preimage. */
export declare function callerAuthPreimageV3(chainId: bigint, method: string, principal: bigint, timestampMs: number | bigint, nonce: bigint, alg: number): Uint8Array;
//# sourceMappingURL=domain.d.ts.map