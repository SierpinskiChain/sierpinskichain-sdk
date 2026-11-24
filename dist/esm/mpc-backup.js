/**
 * Encrypted client-share (`D1`) backup (MPC.md §8.3).
 *
 * The mnemonic is **not** a share and does not derive a share. It is a
 * backup-encryption key: HKDF over the mnemonic entropy seals a copy of `D1`.
 * Losing the mnemonic therefore loses *the backup*, not the account, and the
 * mnemonic can be rotated with `D1 + D2` without changing the address.
 *
 * AES-256-GCM with additional authenticated data binding the ciphertext to
 * `account | group_pubkey | policy_id`, so a backup cannot be transplanted to a
 * different account or group without decryption failing.
 */
import { mnemonicToEntropyAny } from "./wallet-mnemonic.js";
import { base64ToBytes, bytesToBase64, concatBytes, own, randomBytes, UTF8, } from "./mpc-bytes.js";
import { mpcFail } from "./mpc-types.js";
export const BACKUP_VERSION = 1;
const KDF_INFO = UTF8.encode("SPC/mpc/backup/v1/d1");
const AAD_DOMAIN = UTF8.encode("SPC/mpc/backup/v1|");
const SALT_BYTES = 16;
const IV_BYTES = 12;
/** Derive the AES-GCM backup key from a mnemonic + salt (HKDF-SHA256). */
export async function deriveBackupKey(mnemonic, salt) {
    const words = mnemonic.trim().split(/\s+/);
    const entropy = mnemonicToEntropyAny(words);
    if (!entropy) {
        mpcFail("UNAUTHORIZED", "mnemonic is invalid; it cannot unlock the client-share backup");
    }
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", own(entropy), "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: own(salt), info: own(KDF_INFO) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** Seal arbitrary bytes under `key` (AES-256-GCM). */
export async function sealBytes(plaintext, key, aad) {
    const subtle = requireSubtle();
    const iv = randomBytes(IV_BYTES);
    const ct = await subtle.encrypt({ name: "AES-GCM", iv: own(iv), additionalData: own(aad) }, key, own(plaintext));
    return {
        v: BACKUP_VERSION,
        alg: "AES-256-GCM",
        kdf: "hkdf-sha256",
        iv: bytesToBase64(iv),
        ct: bytesToBase64(new Uint8Array(ct)),
    };
}
/** Open a sealed blob. Fails closed on wrong key or tampered metadata. */
export async function openBytes(blob, key, aad) {
    const subtle = requireSubtle();
    try {
        const plain = await subtle.decrypt({
            name: "AES-GCM",
            iv: own(base64ToBytes(blob.iv)),
            additionalData: own(aad),
        }, key, own(base64ToBytes(blob.ct)));
        return new Uint8Array(plain);
    }
    catch {
        mpcFail("UNAUTHORIZED", "backup could not be decrypted (wrong mnemonic or tampered backup)");
    }
}
/** Encrypt the client share under a mnemonic-derived key. */
export async function exportShareBackup(share, mnemonic, meta, createdAtMs = Date.now()) {
    const salt = randomBytes(SALT_BYTES);
    const key = await deriveBackupKey(mnemonic, salt);
    const cipher = await sealBytes(share, key, shareAad(meta));
    return {
        version: BACKUP_VERSION,
        account: meta.account,
        group_pubkey: meta.groupPubkeyHex.toLowerCase(),
        policy_id: meta.policyId,
        created_at_ms: createdAtMs,
        salt: bytesToBase64(salt),
        cipher,
    };
}
/** Decrypt a backup back to the client share. */
export async function importShareBackup(backup, mnemonic) {
    if (backup.version !== BACKUP_VERSION) {
        mpcFail("INVALID_ENVELOPE", `unsupported backup version ${backup.version}`);
    }
    const salt = base64ToBytes(backup.salt);
    const key = await deriveBackupKey(mnemonic, salt);
    return openBytes(backup.cipher, key, shareAad({
        account: backup.account,
        groupPubkeyHex: backup.group_pubkey,
        policyId: backup.policy_id,
    }));
}
/** True when `mnemonic` can open `backup`. Never throws. */
export async function verifyShareBackup(backup, mnemonic) {
    try {
        await importShareBackup(backup, mnemonic);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Re-seal an existing backup under a new mnemonic (rotation). The address and
 * group key are unchanged — only the backup-encryption key changes.
 */
export async function rotateBackupMnemonic(backup, oldMnemonic, newMnemonic, createdAtMs = Date.now()) {
    const share = await importShareBackup(backup, oldMnemonic);
    const meta = {
        account: backup.account,
        groupPubkeyHex: backup.group_pubkey,
        policyId: backup.policy_id,
    };
    return exportShareBackup(share, newMnemonic, meta, createdAtMs);
}
/** Create a backup kit with `copies` independently-salted backups (min 2). */
export async function createBackupSet(share, mnemonic, meta, copies = 2, createdAtMs = Date.now()) {
    if (!Number.isInteger(copies) || copies < 2) {
        mpcFail("INVALID_ENVELOPE", "a backup kit requires at least two copies");
    }
    const backups = [];
    for (let i = 0; i < copies; i++) {
        backups.push(await exportShareBackup(share, mnemonic, meta, createdAtMs));
    }
    return {
        version: 1,
        account: meta.account,
        group_pubkey: meta.groupPubkeyHex.toLowerCase(),
        policy_id: meta.policyId,
        created_at_ms: createdAtMs,
        backups,
    };
}
/** Verify every copy; `ok` requires all copies to open under `mnemonic`. */
export async function verifyBackupSet(set, mnemonic) {
    let valid = 0;
    for (const backup of set.backups) {
        if (await verifyShareBackup(backup, mnemonic))
            valid += 1;
    }
    return { ok: valid === set.backups.length, valid, total: set.backups.length };
}
/** Serialize a kit for storage (contains ciphertext only, never the share). */
export function encodeBackupSet(set) {
    return JSON.stringify(set);
}
/** Parse and validate a stored kit. */
export function decodeBackupSet(raw) {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        }
        catch {
            mpcFail("INVALID_ENVELOPE", "backup kit is not valid JSON");
        }
    }
    const o = value;
    if (!o ||
        o.version !== 1 ||
        typeof o.account !== "string" ||
        typeof o.group_pubkey !== "string" ||
        typeof o.policy_id !== "string" ||
        !Array.isArray(o.backups) ||
        o.backups.length < 2) {
        mpcFail("INVALID_ENVELOPE", "backup kit is missing required fields or copies");
    }
    return o;
}
/** Additional authenticated data binding a sealed share to its account/group. */
export function shareAad(meta) {
    return concatBytes([
        AAD_DOMAIN,
        UTF8.encode(meta.account),
        UTF8.encode("|"),
        UTF8.encode(meta.groupPubkeyHex.toLowerCase()),
        UTF8.encode("|"),
        UTF8.encode(meta.policyId),
    ]);
}
function requireSubtle() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        mpcFail("BACKEND_UNAVAILABLE", "WebCrypto SubtleCrypto is required for MPC backups");
    return subtle;
}
//# sourceMappingURL=mpc-backup.js.map