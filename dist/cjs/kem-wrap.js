"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KEYGEN_SEED_LEN = exports.OVERHEAD = exports.HEADER_LEN = exports.TAG_LEN = exports.NONCE_LEN = exports.CT_LEN = exports.EK_LEN = exports.KEM_ID_MLKEM768 = exports.KEM_WRAP_VERSION = void 0;
exports.generateKemKeyPair = generateKemKeyPair;
exports.envelopePlaintextLen = envelopePlaintextLen;
exports.envelopeLen = envelopeLen;
exports.wrapSecret = wrapSecret;
exports.unwrapSecret = unwrapSecret;
exports.rewrapSecret = rewrapSecret;
exports.bytesToBase64 = bytesToBase64;
exports.base64ToBytes = base64ToBytes;
/**
 * ML-KEM-768 at-rest secret wrapping (TypeScript, mirrors
 * `zig/src/core/kem_wrap.zig`).
 *
 * Envelope v1 (little-endian integers):
 *   [0] version=1  [1] kem_id=1  [2..4] ct_len=1088  [4..8] pt_len
 *   [8..8+ct] kem ciphertext  [..12] aes-gcm nonce  [..pt] ciphertext  [..16] tag
 *
 * The AES-256-GCM key is HKDF-SHA256(shared_secret, salt=header). A fresh
 * encapsulation and nonce are used per wrap, so the key is one-time.
 *
 * Use this for long-lived secrets at rest: MPC shares, KYC document keys
 * (DEKs), escrow attachments. The Zig and TS envelopes are byte-compatible
 * (both implement FIPS 203 ML-KEM-768), so `sierpinski rewrap-envelope` can
 * migrate a TS-wrapped blob and vice versa.
 */
const hkdf_1 = require("@noble/hashes/hkdf");
const sha256_1 = require("@noble/hashes/sha256");
const ml_kem_js_1 = require("@noble/post-quantum/ml-kem.js");
exports.KEM_WRAP_VERSION = 1;
exports.KEM_ID_MLKEM768 = 1;
exports.EK_LEN = 1184;
exports.CT_LEN = 1088;
exports.NONCE_LEN = 12;
exports.TAG_LEN = 16;
exports.HEADER_LEN = 8;
exports.OVERHEAD = exports.HEADER_LEN + exports.CT_LEN + exports.NONCE_LEN + exports.TAG_LEN;
/** ML-KEM-768 keygen seed length (d ‖ z). */
exports.KEYGEN_SEED_LEN = 64;
const KEY_INFO = "sierpinski-kem-wrap-v1 key";
const UTF8 = new TextEncoder();
/** Deterministic keypair for tests / reproducible provisioning. */
function generateKemKeyPair(seed) {
    const s = seed ?? crypto.getRandomValues(new Uint8Array(exports.KEYGEN_SEED_LEN));
    if (s.length !== exports.KEYGEN_SEED_LEN)
        throw new Error(`seed must be ${exports.KEYGEN_SEED_LEN} bytes`);
    const kp = ml_kem_js_1.ml_kem768.keygen(s);
    return { publicKey: kp.publicKey, secretKey: kp.secretKey };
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
function buildHeader(ptLen) {
    const h = new Uint8Array(exports.HEADER_LEN);
    const dv = new DataView(h.buffer);
    h[0] = exports.KEM_WRAP_VERSION;
    h[1] = exports.KEM_ID_MLKEM768;
    dv.setUint16(2, exports.CT_LEN, true);
    dv.setUint32(4, ptLen, true);
    return h;
}
function deriveKey(shared, header) {
    return (0, hkdf_1.hkdf)(sha256_1.sha256, shared, header, UTF8.encode(KEY_INFO), 32);
}
/** Plaintext length declared by a well-formed envelope, or null. */
function envelopePlaintextLen(envelope) {
    if (envelope.length < exports.OVERHEAD)
        return null;
    if (envelope[0] !== exports.KEM_WRAP_VERSION || envelope[1] !== exports.KEM_ID_MLKEM768)
        return null;
    const dv = new DataView(envelope.buffer, envelope.byteOffset, envelope.byteLength);
    if (dv.getUint16(2, true) !== exports.CT_LEN)
        return null;
    const ptLen = dv.getUint32(4, true);
    return envelope.length === exports.OVERHEAD + ptLen ? ptLen : null;
}
function envelopeLen(plaintextLen) {
    return exports.OVERHEAD + plaintextLen;
}
/** Wrap `plaintext` to an ML-KEM-768 public key (1184 bytes). */
async function wrapSecret(recipientPk, plaintext) {
    if (recipientPk.length !== exports.EK_LEN)
        throw new Error(`public key must be ${exports.EK_LEN} bytes`);
    const { cipherText, sharedSecret } = ml_kem_js_1.ml_kem768.encapsulate(recipientPk);
    const header = buildHeader(plaintext.length);
    const nonce = crypto.getRandomValues(new Uint8Array(exports.NONCE_LEN));
    const keyBytes = deriveKey(sharedSecret, header);
    const aes = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
    const sealed = new Uint8Array(await crypto.subtle.encrypt({
        name: "AES-GCM",
        iv: nonce,
        additionalData: header,
    }, aes, plaintext));
    return concat([header, cipherText, nonce, sealed]);
}
/** Unwrap an envelope with the recipient ML-KEM-768 secret key. */
async function unwrapSecret(recipientSk, envelope) {
    const ptLen = envelopePlaintextLen(envelope);
    if (ptLen === null)
        throw new Error("not a valid kem_wrap v1 envelope");
    const header = envelope.subarray(0, exports.HEADER_LEN);
    const cipherText = envelope.subarray(exports.HEADER_LEN, exports.HEADER_LEN + exports.CT_LEN);
    const nonceOff = exports.HEADER_LEN + exports.CT_LEN;
    const nonce = envelope.subarray(nonceOff, nonceOff + exports.NONCE_LEN);
    const sealed = envelope.subarray(nonceOff + exports.NONCE_LEN);
    const sharedSecret = ml_kem_js_1.ml_kem768.decapsulate(cipherText, recipientSk);
    const keyBytes = deriveKey(sharedSecret, header);
    const aes = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
    // TS 5.7 types subarray views as `Uint8Array<ArrayBufferLike>`; WebCrypto
    // wants `BufferSource`, so assert at the boundary.
    const plaintext = await crypto.subtle.decrypt({
        name: "AES-GCM",
        iv: nonce,
        additionalData: header,
    }, aes, sealed);
    return new Uint8Array(plaintext);
}
/** Move a wrapped secret to a new recipient without exposing it outside-process. */
async function rewrapSecret(oldSk, newPk, envelope) {
    const plaintext = await unwrapSecret(oldSk, envelope);
    try {
        return await wrapSecret(newPk, plaintext);
    }
    finally {
        plaintext.fill(0);
    }
}
// ── Base64 helpers for JSON transport ────────────────────────────────────────
function bytesToBase64(bytes) {
    let binary = "";
    for (const b of bytes)
        binary += String.fromCharCode(b);
    return btoa(binary);
}
function base64ToBytes(b64) {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++)
        out[i] = binary.charCodeAt(i);
    return out;
}
//# sourceMappingURL=kem-wrap.js.map