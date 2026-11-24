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
import { openBytes, shareAad } from "./mpc-backup.js";
import { base64ToBytes, bytesToBase64, own, randomBytes, UTF8 } from "./mpc-bytes.js";
import { mpcFail } from "./mpc-types.js";
const PRF_INFO = UTF8.encode("SPC/mpc/webauthn-prf/v1");
const PRF_SALT_BYTES = 32;
const PBKDF2_ITERATIONS = 210_000;
export function isWebAuthnAvailable() {
    const nav = globalThis.navigator;
    return (!!nav &&
        typeof nav.credentials === "object" &&
        nav.credentials !== null &&
        typeof nav.credentials.create === "function" &&
        typeof nav.credentials.get === "function");
}
/** Whether a built-in platform authenticator (Touch ID / Windows Hello) exists. */
export async function isPlatformAuthenticatorAvailable() {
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
export async function createPrfCredential(opts) {
    const nav = requireWebAuthn();
    const salt = opts.salt ?? randomBytes(PRF_SALT_BYTES);
    const userId = opts.userId ?? randomBytes(16);
    // The `prf` extension is not in the DOM lib's type definitions.
    const publicKey = {
        challenge: own(randomBytes(32)),
        rp: { id: opts.rpId, name: opts.rpName ?? "Sierpinski" },
        user: {
            id: own(userId),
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
        mpcFail("SESSION_NOT_APPROVED", "passkey creation was cancelled");
    const credentialId = new Uint8Array(cred.rawId);
    const prfOutput = await getPrfOutput(credentialId, salt, opts.rpId);
    return { credentialId, prfOutput, salt };
}
/** Evaluate the PRF for an existing credential and return the secret output. */
export async function getPrfOutput(credentialId, salt, rpId) {
    const nav = requireWebAuthn();
    const publicKey = {
        challenge: own(randomBytes(32)),
        ...(rpId ? { rpId } : {}),
        allowCredentials: [{ type: "public-key", id: own(credentialId) }],
        userVerification: "required",
        timeout: 60_000,
        extensions: { prf: { eval: { first: own(salt) } } },
    };
    const cred = (await nav.get({ publicKey }));
    if (!cred)
        mpcFail("SESSION_NOT_APPROVED", "passkey assertion was cancelled");
    const results = cred.getClientExtensionResults();
    const first = results.prf?.results?.first;
    if (!first) {
        mpcFail("BACKEND_UNAVAILABLE", "authenticator did not return a PRF output; use a passcode fallback");
    }
    return new Uint8Array(first);
}
/** HKDF the PRF secret into an AES-GCM key that wraps `D1`. */
export async function derivePrfWrapKey(prfOutput, salt) {
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", own(prfOutput), "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: own(salt), info: own(PRF_INFO) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** PBKDF2 passcode fallback. Weaker than PRF; use only when PRF is absent. */
export async function derivePasscodeKey(passcode, salt, iterations = PBKDF2_ITERATIONS) {
    if (passcode.length < 8)
        mpcFail("UNAUTHORIZED", "passcode must be at least 8 characters");
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", own(UTF8.encode(passcode)), "PBKDF2", false, [
        "deriveKey",
    ]);
    return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: own(salt), iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** Unseal the client share with a key produced by PRF or the passcode fallback. */
export async function unwrapClientShare(share, key) {
    const meta = {
        account: share.account,
        groupPubkeyHex: share.groupPubkeyHex,
        policyId: share.policyId,
    };
    return openBytes(share.blob, key, shareAad(meta));
}
/** Recover the PRF salt/credential id from a sealed share (both are public). */
export function sealedShareSecrets(share) {
    return { salt: base64ToBytes(share.prfSalt), credentialId: base64ToBytes(share.credentialId) };
}
/** Serialize a sealed share for storage (kept JSON-safe, no secrets in the clear). */
export function encodeSealedShare(share) {
    return JSON.stringify(share);
}
export function decodeSealedShare(raw) {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        }
        catch {
            mpcFail("INVALID_ENVELOPE", "sealed share is not valid JSON");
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
        mpcFail("INVALID_ENVELOPE", "sealed share is missing required fields");
    }
    return o;
}
/** base64 helper re-exported for callers that store the salt themselves. */
export { bytesToBase64 };
function requireWebAuthn() {
    if (!isWebAuthnAvailable()) {
        mpcFail("BACKEND_UNAVAILABLE", "WebAuthn is not available in this environment");
    }
    return globalThis.navigator.credentials;
}
function requireSubtle() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        mpcFail("BACKEND_UNAVAILABLE", "WebCrypto SubtleCrypto is required");
    return subtle;
}
//# sourceMappingURL=mpc-webauthn.js.map