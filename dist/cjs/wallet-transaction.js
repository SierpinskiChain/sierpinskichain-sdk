"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signingBytes = signingBytes;
exports.signingBytesV2 = signingBytesV2;
exports.signTransaction = signTransaction;
exports.verifyTransaction = verifyTransaction;
exports.signCallerAuth = signCallerAuth;
exports.toHex = toHex;
exports.fromHex = fromHex;
exports.contractCallSigningMessage = contractCallSigningMessage;
exports.signContractCall = signContractCall;
exports.signContractCallWithWallet = signContractCallWithWallet;
exports.signTransactionWithMpc = signTransactionWithMpc;
exports.signContractCallWithMpc = signContractCallWithMpc;
/**
 * Signed transaction format, matching the Zig wallet SignedTx struct.
 * All hex strings are lowercase.
 */
const wallet_slip0010_js_1 = require("./wallet-slip0010.js");
const domain_js_1 = require("./domain.js");
/** The legacy (v1) bytes that are signed: from(15) + to(15) + amount(8 LE) + nonce(8 LE) */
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
/** The v2 (chain-id domain-separated) bytes that are signed. */
function signingBytesV2(chainId, from, to, amount, nonce) {
    return (0, domain_js_1.transferPreimage)(chainId, from, to, amount, nonce);
}
/** Sign a transfer and return a SignedTx. */
function signTransaction(key, from, to, amount, nonce, opts = {}) {
    const version = opts.version ?? domain_js_1.SIG_VERSION_LEGACY;
    const msg = version === domain_js_1.SIG_VERSION_V2
        ? signingBytesV2(opts.chainId ?? 0n, from, to, amount, nonce)
        : signingBytes(from, to, amount, nonce);
    const sig = (0, wallet_slip0010_js_1.sign)(key, msg);
    const pub = (0, wallet_slip0010_js_1.toPublicKeyBytes)(key);
    const tx = {
        from,
        to,
        amount,
        nonce,
        signature: toHex(sig),
        pubkey: toHex(pub),
    };
    if (version === domain_js_1.SIG_VERSION_V2)
        tx.sig_version = domain_js_1.SIG_VERSION_V2;
    return tx;
}
/** Verify a SignedTx signature. Returns true if valid. */
function verifyTransaction(tx, opts = {}) {
    try {
        const msg = tx.sig_version === domain_js_1.SIG_VERSION_V2
            ? signingBytesV2(opts.chainId ?? 0n, tx.from, tx.to, tx.amount, tx.nonce)
            : signingBytes(tx.from, tx.to, tx.amount, tx.nonce);
        const sig = fromHex(tx.signature);
        const pub = fromHex(tx.pubkey);
        return (0, wallet_slip0010_js_1.verify)(sig, msg, pub);
    }
    catch {
        return false;
    }
}
/**
 * Sign an authenticated RPC caller (see `RpcServer.verifySignedCallerAuth`).
 * Defaults to v2; pass `{ version: 1 }` during the migration window.
 */
function signCallerAuth(key, method, principal, nonce, opts = {}) {
    const ts = opts.timestampMs ?? Date.now();
    const version = opts.version ?? domain_js_1.SIG_VERSION_V2;
    const msg = version === domain_js_1.SIG_VERSION_V2
        ? (0, domain_js_1.callerAuthPreimage)(opts.chainId ?? 0n, method, principal, ts, BigInt(nonce))
        : (0, domain_js_1.callerAuthSigningBytesLegacy)(method, principal, ts, BigInt(nonce));
    const sig = (0, wallet_slip0010_js_1.sign)(key, msg);
    return {
        caller_pubkey: toHex((0, wallet_slip0010_js_1.toPublicKeyBytes)(key)),
        caller_signature: toHex(sig),
        caller_ts_ms: ts,
        caller_nonce: nonce,
        caller_sig_version: version,
    };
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
/** Build the signing message string: "{contract_sp}|{method}|{args}|{timestamp_ms}|{nonce}" */
function contractCallSigningMessage(contractSp, method, args, timestampMs, nonce) {
    return contractSp + "|" + method + "|" + args + "|" + timestampMs + "|" + nonce;
}
/** Sign a contract call with an HdKey. Returns the auth params to attach to the RPC request. */
function signContractCall(key, contractSp, method, args, nonce) {
    const ts = Date.now();
    const msg = contractCallSigningMessage(contractSp, method, args, ts, nonce);
    const sig = (0, wallet_slip0010_js_1.sign)(key, new TextEncoder().encode(msg));
    const pub = (0, wallet_slip0010_js_1.toPublicKeyBytes)(key);
    return {
        caller_pubkey: toHex(pub),
        caller_signature: toHex(sig),
        caller_ts_ms: ts,
        caller_nonce: nonce,
    };
}
/**
 * Sign a contract call using a string signing function (e.g. TriWallet signMessage).
 * The signFn receives the message string and returns a hex-encoded signature.
 */
async function signContractCallWithWallet(signFn, pubkeyHex, contractSp, method, args, nonce) {
    const ts = Date.now();
    const msg = contractCallSigningMessage(contractSp, method, args, ts, nonce);
    const sigHex = await signFn(msg);
    return {
        caller_pubkey: pubkeyHex,
        caller_signature: sigHex.startsWith("0x") ? sigHex.slice(2) : sigHex,
        caller_ts_ms: ts,
        caller_nonce: nonce,
    };
}
// ── MPC (threshold) signing ──────────────────────────────────────────────────
/**
 * Sign a transfer with an MPC signer. Returns the same `SignedTx` shape as the
 * single-key path, so node submission and callers are unchanged.
 */
async function signTransactionWithMpc(signer, from, to, amount, nonce) {
    return signer.signTransaction(from, to, amount, nonce);
}
/**
 * Sign a contract call with an MPC signer. The aggregate is a standard Ed25519
 * signature over the same `contract|method|args|ts|nonce` bytes the node
 * verifies for `callContract`.
 */
async function signContractCallWithMpc(signer, contractSp, method, args, nonce) {
    return signer.signContractCall(contractSp, method, args, nonce);
}
//# sourceMappingURL=wallet-transaction.js.map