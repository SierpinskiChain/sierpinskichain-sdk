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
import { type EncryptedShareBlob } from "./mpc-backup.js";
import { bytesToBase64 } from "./mpc-bytes.js";
export interface PrfCredentialOptions {
    rpId: string;
    rpName?: string;
    userName?: string;
    userDisplayName?: string;
    /** Stable user handle; random when omitted. */
    userId?: Uint8Array;
    /** PRF evaluation input; random when omitted. */
    salt?: Uint8Array;
}
export interface PrfCredential {
    credentialId: Uint8Array;
    /** Secret PRF output used to derive the share-wrapping key. */
    prfOutput: Uint8Array;
    salt: Uint8Array;
}
/** The sealed form stored on the device (cipher + the PRF salt). */
export interface SealedClientShare {
    blob: EncryptedShareBlob;
    account: string;
    groupPubkeyHex: string;
    policyId: string;
    /** base64 PRF salt; public, must match the one used to seal. */
    prfSalt: string;
    /** base64 credential id, so the device can select the right passkey. */
    credentialId: string;
}
export declare function isWebAuthnAvailable(): boolean;
/** Whether a built-in platform authenticator (Touch ID / Windows Hello) exists. */
export declare function isPlatformAuthenticatorAvailable(): Promise<boolean>;
/**
 * Create a passkey that supports the PRF extension and return its PRF output.
 * The credential is scoped to `rpId`; the same credential is reused for every
 * unwrap by passing its `credentialId` to `getPrfOutput`.
 */
export declare function createPrfCredential(opts: PrfCredentialOptions): Promise<PrfCredential>;
/** Evaluate the PRF for an existing credential and return the secret output. */
export declare function getPrfOutput(credentialId: Uint8Array, salt: Uint8Array, rpId?: string): Promise<Uint8Array>;
/** HKDF the PRF secret into an AES-GCM key that wraps `D1`. */
export declare function derivePrfWrapKey(prfOutput: Uint8Array, salt: Uint8Array): Promise<CryptoKey>;
/** PBKDF2 passcode fallback. Weaker than PRF; use only when PRF is absent. */
export declare function derivePasscodeKey(passcode: string, salt: Uint8Array, iterations?: number): Promise<CryptoKey>;
/** Unseal the client share with a key produced by PRF or the passcode fallback. */
export declare function unwrapClientShare(share: SealedClientShare, key: CryptoKey): Promise<Uint8Array>;
/** Recover the PRF salt/credential id from a sealed share (both are public). */
export declare function sealedShareSecrets(share: SealedClientShare): {
    salt: Uint8Array;
    credentialId: Uint8Array;
};
/** Serialize a sealed share for storage (kept JSON-safe, no secrets in the clear). */
export declare function encodeSealedShare(share: SealedClientShare): string;
export declare function decodeSealedShare(raw: string | Record<string, unknown>): SealedClientShare;
/** base64 helper re-exported for callers that store the salt themselves. */
export { bytesToBase64 };
//# sourceMappingURL=mpc-webauthn.d.ts.map