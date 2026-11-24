"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UTF8 = void 0;
exports.randomBytes = randomBytes;
exports.bytesToBase64 = bytesToBase64;
exports.base64ToBytes = base64ToBytes;
exports.bytesToBase64Url = bytesToBase64Url;
exports.own = own;
exports.concatBytes = concatBytes;
/**
 * Small byte/base64 helpers shared by the MPC client, backup and WebAuthn
 * modules. Browser- and Bun-safe: only `btoa`/`atob` and WebCrypto are used.
 */
const mpc_types_js_1 = require("./mpc-types.js");
function randomBytes(n) {
    const c = globalThis.crypto;
    if (!c || typeof c.getRandomValues !== "function") {
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "WebCrypto is required for MPC");
    }
    return c.getRandomValues(new Uint8Array(n));
}
function bytesToBase64(bytes) {
    let s = "";
    for (const b of bytes)
        s += String.fromCharCode(b);
    return btoa(s);
}
function base64ToBytes(value) {
    let s;
    try {
        s = atob(value);
    }
    catch {
        (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "value is not valid base64");
    }
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++)
        out[i] = s.charCodeAt(i);
    return out;
}
function bytesToBase64Url(bytes) {
    return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** Copy into a plain `ArrayBuffer`-backed view for WebCrypto `BufferSource`. */
function own(bytes) {
    const out = new Uint8Array(bytes.length);
    out.set(bytes);
    return out;
}
function concatBytes(parts) {
    let len = 0;
    for (const p of parts)
        len += p.length;
    const out = new Uint8Array(len);
    let off = 0;
    for (const p of parts) {
        out.set(p, off);
        off += p.length;
    }
    return out;
}
exports.UTF8 = new TextEncoder();
//# sourceMappingURL=mpc-bytes.js.map