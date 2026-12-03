"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DOMAIN_PREFIX_V3 = exports.SIG_VERSION_V4 = exports.SIG_VERSION_V3 = exports.DomainTag = exports.DOMAIN_PREFIX = exports.SIG_VERSION_V2 = exports.SIG_VERSION_LEGACY = void 0;
exports.transferPreimage = transferPreimage;
exports.tokenTransferPreimage = tokenTransferPreimage;
exports.callerAuthPreimage = callerAuthPreimage;
exports.mpcThresholdPreimage = mpcThresholdPreimage;
exports.callerAuthSigningBytesLegacy = callerAuthSigningBytesLegacy;
exports.issuerIdFromPublicKey = issuerIdFromPublicKey;
exports.transferPreimageV3 = transferPreimageV3;
exports.tokenTransferPreimageV3 = tokenTransferPreimageV3;
exports.callerAuthPreimageV3 = callerAuthPreimageV3;
/**
 * Signing domain separation (mirrors the Zig `core/domain.zig`).
 *
 * v1 preimages concatenate fields with no domain tag or chain id, so a
 * signature can be replayed across chains or confused with another operation
 * type. v2 preimages prefix every message with a fixed domain string, a
 * one-byte operation tag, and the chain id, and length-prefix variable-size
 * fields to remove concatenation ambiguity.
 *
 * The wire layout must stay byte-for-byte identical to the Zig implementation;
 * the known-answer vectors are shared between the Zig and TypeScript tests.
 */
const blake3_1 = require("@noble/hashes/blake3");
exports.SIG_VERSION_LEGACY = 1;
exports.SIG_VERSION_V2 = 2;
/** Fixed domain prefix for every v2 preimage (ASCII, 6 bytes). */
exports.DOMAIN_PREFIX = "SPC/v2";
exports.DomainTag = {
    transfer: 1,
    callerAuth: 2,
    mpcThreshold: 3,
    oraclePrice: 4,
    oracleReserve: 5,
    auditTip: 6,
    btcWithdraw: 7,
    storagePor: 8,
    tokenTransfer: 9,
    blockProposal: 10,
};
const UTF8 = new TextEncoder();
function u16le(v) {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, v, true);
    return b;
}
function u64le(v) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigUint64(0, v, true);
    return b;
}
function utf8(s) {
    return UTF8.encode(s);
}
/** One-byte length prefix, matching the Zig `putBytes` + `@min(len, max)`. */
function lp1(bytes, max = 255) {
    const n = Math.min(bytes.length, max);
    const out = new Uint8Array(1 + n);
    out[0] = n;
    out.set(bytes.subarray(0, n), 1);
    return out;
}
/** Two-byte little-endian length prefix, matching the Zig `putU16`. */
function lp2(bytes, max = 256) {
    const n = Math.min(bytes.length, max);
    const out = new Uint8Array(2 + n);
    new DataView(out.buffer).setUint16(0, n, true);
    out.set(bytes.subarray(0, n), 2);
    return out;
}
function concat(parts) {
    let total = 0;
    for (const p of parts)
        total += p.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
        out.set(p, off);
        off += p.length;
    }
    return out;
}
function header(tag, chainId) {
    return concat([utf8(exports.DOMAIN_PREFIX), Uint8Array.of(tag), u64le(chainId)]);
}
/** v2 native transfer preimage. */
function transferPreimage(chainId, from, to, amount, nonce) {
    return concat([
        header(exports.DomainTag.transfer, chainId),
        lp1(utf8(from)),
        lp1(utf8(to)),
        u64le(amount),
        u64le(nonce),
    ]);
}
/** v2 token transfer preimage (binds the sender, unlike the legacy string). */
function tokenTransferPreimage(chainId, from, tokenSymbol, to, amount, nonce) {
    return concat([
        header(exports.DomainTag.tokenTransfer, chainId),
        lp1(utf8(from)),
        lp1(utf8(tokenSymbol), 32),
        lp1(utf8(to)),
        u64le(amount),
        u64le(nonce),
    ]);
}
/** v2 caller-auth preimage. */
function callerAuthPreimage(chainId, method, principal, timestampMs, nonce) {
    return concat([
        header(exports.DomainTag.callerAuth, chainId),
        lp2(utf8(method)),
        u64le(principal),
        u64le(BigInt(timestampMs)),
        u64le(nonce),
    ]);
}
/**
 * v2 MPC threshold-execution preimage (mirrors `domain.zig`
 * `mpcThresholdPreimage`): header || account_id || tx_id || type || data.
 */
function mpcThresholdPreimage(chainId, accountId, txId, proposalType, data) {
    return concat([
        header(exports.DomainTag.mpcThreshold, chainId),
        u64le(accountId),
        u64le(txId),
        Uint8Array.of(proposalType & 0xff),
        lp2(data),
    ]);
}
/**
 * Legacy v1 caller-auth bytes: BLAKE3(method)[0..8] || principal_le8 ||
 * timestamp_ms_le8 || nonce_le8. Kept for the migration window.
 */
function callerAuthSigningBytesLegacy(method, principal, timestampMs, nonce) {
    const digest = (0, blake3_1.blake3)(utf8(method));
    const out = new Uint8Array(32);
    out.set(digest.subarray(0, 8), 0);
    const dv = new DataView(out.buffer);
    dv.setBigUint64(8, principal, true);
    dv.setBigUint64(16, BigInt(timestampMs), true);
    dv.setBigUint64(24, nonce, true);
    return out;
}
/**
 * Derive the principal id from a public key: BLAKE3(pubkey)[0..8] as a
 * little-endian u64. Mirrors `trust_sync.issuerIdFromPublicKey`.
 */
function issuerIdFromPublicKey(pubkey) {
    const digest = (0, blake3_1.blake3)(pubkey);
    return new DataView(digest.buffer, digest.byteOffset, 8).getBigUint64(0, true);
}
// ── v3/v4 (algorithm-tagged) preimages ──────────────────────────────────────
// Mirrors `zig/src/core/domain.zig`. The algorithm byte is the address-registry
// ID and is also hashed into the v3 address.
exports.SIG_VERSION_V3 = 3;
exports.SIG_VERSION_V4 = 4;
/** Domain prefix for every v3 preimage (ASCII, 6 bytes). */
exports.DOMAIN_PREFIX_V3 = "SPC/v3";
function headerV3(tag, chainId, alg) {
    return concat([utf8(exports.DOMAIN_PREFIX_V3), Uint8Array.of(tag), u64le(chainId), Uint8Array.of(alg & 0xff)]);
}
/** v3 native transfer preimage: `"SPC/v3" || tag || chain_id || alg || ...`. */
function transferPreimageV3(chainId, from, to, amount, nonce, alg) {
    return concat([
        headerV3(exports.DomainTag.transfer, chainId, alg),
        lp1(utf8(from)),
        lp1(utf8(to)),
        u64le(amount),
        u64le(nonce),
    ]);
}
/** v3 token-transfer preimage. */
function tokenTransferPreimageV3(chainId, from, tokenSymbol, to, amount, nonce, alg) {
    return concat([
        headerV3(exports.DomainTag.tokenTransfer, chainId, alg),
        lp1(utf8(from)),
        lp1(utf8(tokenSymbol), 32),
        lp1(utf8(to)),
        u64le(amount),
        u64le(nonce),
    ]);
}
/** v3 caller-auth preimage. */
function callerAuthPreimageV3(chainId, method, principal, timestampMs, nonce, alg) {
    return concat([
        headerV3(exports.DomainTag.callerAuth, chainId, alg),
        lp2(utf8(method)),
        u64le(principal),
        u64le(BigInt(timestampMs)),
        u64le(nonce),
    ]);
}
//# sourceMappingURL=domain.js.map