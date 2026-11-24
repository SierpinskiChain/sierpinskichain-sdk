"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bytesToBase64 = void 0;
exports.isWebAuthnAvailable = isWebAuthnAvailable;
exports.isPlatformAuthenticatorAvailable = isPlatformAuthenticatorAvailable;
exports.createPrfCredential = createPrfCredential;
exports.getPrfOutput = getPrfOutput;
exports.derivePrfWrapKey = derivePrfWrapKey;
exports.derivePasscodeKey = derivePasscodeKey;
exports.unwrapClientShare = unwrapClientShare;
exports.sealedShareSecrets = sealedShareSecrets;
exports.encodeSealedShare = encodeSealedShare;
exports.decodeSealedShare = decodeSealedShare;
/**
 * WebAuthn PRF helper for unwrapping the client share (`D1`) (MPC.md §7.3).
 *
 * A passkey used only for "unlock" is a convenience gate: its wrapping key is
 * derived from public values (`credentialId` + salt). That is not secrecy. To
 * protect `D1`, the wrap key must come from a **secret** the authenticator
 * produces — the WebAuthn **PRF extension** — or a platform secure-enclave key.
 *
 * Passcode + PBKDF2 remains as a fallback, and is explicitly weaker.
 *
 * Everything here is feature-detected so importing the module in Node/Bun (or a
 * browser without WebAuthn) does not throw; calls fail closed with a typed code.
 */
const mpc_backup_js_1 = require("./mpc-backup.js");
const mpc_bytes_js_1 = require("./mpc-bytes.js");
Object.defineProperty(exports, "bytesToBase64", { enumerable: true, get: function () { return mpc_bytes_js_1.bytesToBase64; } });
const mpc_types_js_1 = require("./mpc-types.js");
const PRF_INFO = mpc_bytes_js_1.UTF8.encode("SPC/mpc/webauthn-prf/v1");
const PRF_SALT_BYTES = 32;
const PBKDF2_ITERATIONS = 210_000;
function isWebAuthnAvailable() {
    const nav = globalThis.navigator;
    return (!!nav &&
        typeof nav.credentials === "object" &&
        nav.credentials !== null &&
        typeof nav.credentials.create === "function" &&
        typeof nav.credentials.get === "function");
}
/** Whether a built-in platform authenticator (Touch ID / Windows Hello) exists. */
async function isPlatformAuthenticatorAvailable() {
    const pkc = globalThis.PublicKeyCredential;
    if (!pkc || typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable !== "function")
        return false;
    try {
        return await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    catch {
        return false;
    }
}
/**
 * Create a passkey that supports the PRF extension and return its PRF output.
 * The credential is scoped to `rpId`; the same credential is reused for every
 * unwrap by passing its `credentialId` to `getPrfOutput`.
 */
async function createPrfCredential(opts) {
    const nav = requireWebAuthn();
    const salt = opts.salt ?? (0, mpc_bytes_js_1.randomBytes)(PRF_SALT_BYTES);
    const userId = opts.userId ?? (0, mpc_bytes_js_1.randomBytes)(16);
    // The `prf` extension is not in the DOM lib's type definitions.
    const publicKey = {
        challenge: (0, mpc_bytes_js_1.own)((0, mpc_bytes_js_1.randomBytes)(32)),
        rp: { id: opts.rpId, name: opts.rpName ?? "Sierpinski" },
        user: {
            id: (0, mpc_bytes_js_1.own)(userId),
            name: opts.userName ?? "mpc-user",
            displayName: opts.userDisplayName ?? opts.userName ?? "MPC user",
        },
        pubKeyCredParams: [
            { type: "public-key", alg: -7 }, // ES256
            { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
            residentKey: "preferred",
        },
        timeout: 60_000,
        attestation: "none",
        extensions: { prf: {} },
    };
    const cred = (await nav.create({ publicKey }));
    if (!cred)
        (0, mpc_types_js_1.mpcFail)("SESSION_NOT_APPROVED", "passkey creation was cancelled");
    const credentialId = new Uint8Array(cred.rawId);
    const prfOutput = await getPrfOutput(credentialId, salt, opts.rpId);
    return { credentialId, prfOutput, salt };
}
/** Evaluate the PRF for an existing credential and return the secret output. */
async function getPrfOutput(credentialId, salt, rpId) {
    const nav = requireWebAuthn();
    const publicKey = {
        challenge: (0, mpc_bytes_js_1.own)((0, mpc_bytes_js_1.randomBytes)(32)),
        ...(rpId ? { rpId } : {}),
        allowCredentials: [{ type: "public-key", id: (0, mpc_bytes_js_1.own)(credentialId) }],
        userVerification: "required",
        timeout: 60_000,
        extensions: { prf: { eval: { first: (0, mpc_bytes_js_1.own)(salt) } } },
    };
    const cred = (await nav.get({ publicKey }));
    if (!cred)
        (0, mpc_types_js_1.mpcFail)("SESSION_NOT_APPROVED", "passkey assertion was cancelled");
    const results = cred.getClientExtensionResults();
    const first = results.prf?.results?.first;
    if (!first) {
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "authenticator did not return a PRF output; use a passcode fallback");
    }
    return new Uint8Array(first);
}
/** HKDF the PRF secret into an AES-GCM key that wraps `D1`. */
async function derivePrfWrapKey(prfOutput, salt) {
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", (0, mpc_bytes_js_1.own)(prfOutput), "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: (0, mpc_bytes_js_1.own)(salt), info: (0, mpc_bytes_js_1.own)(PRF_INFO) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** PBKDF2 passcode fallback. Weaker than PRF; use only when PRF is absent. */
async function derivePasscodeKey(passcode, salt, iterations = PBKDF2_ITERATIONS) {
    if (passcode.length < 8)
        (0, mpc_types_js_1.mpcFail)("UNAUTHORIZED", "passcode must be at least 8 characters");
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", (0, mpc_bytes_js_1.own)(mpc_bytes_js_1.UTF8.encode(passcode)), "PBKDF2", false, [
        "deriveKey",
    ]);
    return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: (0, mpc_bytes_js_1.own)(salt), iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** Unseal the client share with a key produced by PRF or the passcode fallback. */
async function unwrapClientShare(share, key) {
    const meta = {
        account: share.account,
        groupPubkeyHex: share.groupPubkeyHex,
        policyId: share.policyId,
    };
    return (0, mpc_backup_js_1.openBytes)(share.blob, key, (0, mpc_backup_js_1.shareAad)(meta));
}
/** Recover the PRF salt/credential id from a sealed share (both are public). */
function sealedShareSecrets(share) {
    return { salt: (0, mpc_bytes_js_1.base64ToBytes)(share.prfSalt), credentialId: (0, mpc_bytes_js_1.base64ToBytes)(share.credentialId) };
}
/** Serialize a sealed share for storage (kept JSON-safe, no secrets in the clear). */
function encodeSealedShare(share) {
    return JSON.stringify(share);
}
function decodeSealedShare(raw) {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        }
        catch {
            (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "sealed share is not valid JSON");
        }
    }
    const o = value;
    if (!o ||
        typeof o.account !== "string" ||
        typeof o.groupPubkeyHex !== "string" ||
        typeof o.policyId !== "string" ||
        typeof o.prfSalt !== "string" ||
        typeof o.credentialId !== "string" ||
        typeof o.blob !== "object") {
        (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "sealed share is missing required fields");
    }
    return o;
}
function requireWebAuthn() {
    if (!isWebAuthnAvailable()) {
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "WebAuthn is not available in this environment");
    }
    return globalThis.navigator.credentials;
}
function requireSubtle() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "WebCrypto SubtleCrypto is required");
    return subtle;
}
//# sourceMappingURL=mpc-webauthn.js.map