"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signingBytes = signingBytes;
exports.signTransaction = signTransaction;
exports.verifyTransaction = verifyTransaction;
exports.toHex = toHex;
exports.fromHex = fromHex;
exports.contractCallSigningBytes = contractCallSigningBytes;
exports.signContractCall = signContractCall;
/**
 * Signed transaction format, matching the Zig wallet SignedTx struct.
 * All hex strings are lowercase.
 */
const wallet_slip0010_js_1 = require("./wallet-slip0010.js");
const blake3_1 = require("@noble/hashes/blake3");
/** The bytes that are signed: from(15) + to(15) + amount(8 LE) + nonce(8 LE) */
function signingBytes(from, to, amount, nonce) {
    const buf = new Uint8Array(46);
    const enc = new TextEncoder();
    buf.set(enc.encode(from.slice(0, 15)), 0);
    buf.set(enc.encode(to.slice(0, 15)), 15);
    const view = new DataView(buf.buffer);
    view.setBigUint64(30, amount, true /* little-endian */);
    view.setBigUint64(38, nonce, true /* little-endian */);
    return buf;
}
/** Sign a transfer and return a SignedTx. */
function signTransaction(key, from, to, amount, nonce) {
    const msg = signingBytes(from, to, amount, nonce);
    const sig = (0, wallet_slip0010_js_1.sign)(key, msg);
    const pub = (0, wallet_slip0010_js_1.toPublicKeyBytes)(key);
    return {
        from,
        to,
        amount,
        nonce,
        signature: toHex(sig),
        pubkey: toHex(pub),
    };
}
/** Verify a SignedTx signature. Returns true if valid. */
function verifyTransaction(tx) {
    try {
        const msg = signingBytes(tx.from, tx.to, tx.amount, tx.nonce);
        const sig = fromHex(tx.signature);
        const pub = fromHex(tx.pubkey);
        return (0, wallet_slip0010_js_1.verify)(sig, msg, pub);
    }
    catch {
        return false;
    }
}
// ── Hex helpers ───────────────────────────────────────────────────────────────
function toHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
    if (hex.length % 2 !== 0)
        throw new Error("invalid hex string");
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
}
/** Build the signing message: Blake3(contract_sp || method || args || ts LE u64 || nonce LE u64) */
function contractCallSigningBytes(contractSp, method, args, timestampMs, nonce) {
    const enc = new TextEncoder();
    const parts = [
        enc.encode(contractSp),
        enc.encode(method),
        enc.encode(args),
    ];
    const tsBuf = new Uint8Array(8);
    new DataView(tsBuf.buffer).setBigUint64(0, BigInt(timestampMs), true);
    parts.push(tsBuf);
    const nonceBuf = new Uint8Array(8);
    new DataView(nonceBuf.buffer).setBigUint64(0, BigInt(nonce), true);
    parts.push(nonceBuf);
    const totalLen = parts.reduce((s, p) => s + p.length, 0);
    const msg = new Uint8Array(totalLen);
    let off = 0;
    for (const p of parts) {
        msg.set(p, off);
        off += p.length;
    }
    return (0, blake3_1.blake3)(msg);
}
/** Sign a contract call. Returns the auth params to attach to the RPC request. */
function signContractCall(key, contractSp, method, args, nonce) {
    const ts = Date.now();
    const msg = contractCallSigningBytes(contractSp, method, args, ts, nonce);
    const sig = (0, wallet_slip0010_js_1.sign)(key, msg);
    const pub = (0, wallet_slip0010_js_1.toPublicKeyBytes)(key);
    return {
        caller_pubkey: toHex(pub),
        caller_signature: toHex(sig),
        caller_ts_ms: ts,
        caller_nonce: nonce,
    };
}
//# sourceMappingURL=wallet-transaction.js.map