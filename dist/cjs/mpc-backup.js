"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BACKUP_VERSION = void 0;
exports.deriveBackupKey = deriveBackupKey;
exports.sealBytes = sealBytes;
exports.openBytes = openBytes;
exports.exportShareBackup = exportShareBackup;
exports.importShareBackup = importShareBackup;
exports.verifyShareBackup = verifyShareBackup;
exports.rotateBackupMnemonic = rotateBackupMnemonic;
exports.createBackupSet = createBackupSet;
exports.verifyBackupSet = verifyBackupSet;
exports.encodeBackupSet = encodeBackupSet;
exports.decodeBackupSet = decodeBackupSet;
exports.shareAad = shareAad;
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
const wallet_mnemonic_js_1 = require("./wallet-mnemonic.js");
const mpc_bytes_js_1 = require("./mpc-bytes.js");
const mpc_types_js_1 = require("./mpc-types.js");
exports.BACKUP_VERSION = 1;
const KDF_INFO = mpc_bytes_js_1.UTF8.encode("SPC/mpc/backup/v1/d1");
const AAD_DOMAIN = mpc_bytes_js_1.UTF8.encode("SPC/mpc/backup/v1|");
const SALT_BYTES = 16;
const IV_BYTES = 12;
/** Derive the AES-GCM backup key from a mnemonic + salt (HKDF-SHA256). */
async function deriveBackupKey(mnemonic, salt) {
    const words = mnemonic.trim().split(/\s+/);
    const entropy = (0, wallet_mnemonic_js_1.mnemonicToEntropyAny)(words);
    if (!entropy) {
        (0, mpc_types_js_1.mpcFail)("UNAUTHORIZED", "mnemonic is invalid; it cannot unlock the client-share backup");
    }
    const subtle = requireSubtle();
    const base = await subtle.importKey("raw", (0, mpc_bytes_js_1.own)(entropy), "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: (0, mpc_bytes_js_1.own)(salt), info: (0, mpc_bytes_js_1.own)(KDF_INFO) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** Seal arbitrary bytes under `key` (AES-256-GCM). */
async function sealBytes(plaintext, key, aad) {
    const subtle = requireSubtle();
    const iv = (0, mpc_bytes_js_1.randomBytes)(IV_BYTES);
    const ct = await subtle.encrypt({ name: "AES-GCM", iv: (0, mpc_bytes_js_1.own)(iv), additionalData: (0, mpc_bytes_js_1.own)(aad) }, key, (0, mpc_bytes_js_1.own)(plaintext));
    return {
        v: exports.BACKUP_VERSION,
        alg: "AES-256-GCM",
        kdf: "hkdf-sha256",
        iv: (0, mpc_bytes_js_1.bytesToBase64)(iv),
        ct: (0, mpc_bytes_js_1.bytesToBase64)(new Uint8Array(ct)),
    };
}
/** Open a sealed blob. Fails closed on wrong key or tampered metadata. */
async function openBytes(blob, key, aad) {
    const subtle = requireSubtle();
    try {
        const plain = await subtle.decrypt({
            name: "AES-GCM",
            iv: (0, mpc_bytes_js_1.own)((0, mpc_bytes_js_1.base64ToBytes)(blob.iv)),
            additionalData: (0, mpc_bytes_js_1.own)(aad),
        }, key, (0, mpc_bytes_js_1.own)((0, mpc_bytes_js_1.base64ToBytes)(blob.ct)));
        return new Uint8Array(plain);
    }
    catch {
        (0, mpc_types_js_1.mpcFail)("UNAUTHORIZED", "backup could not be decrypted (wrong mnemonic or tampered backup)");
    }
}
/** Encrypt the client share under a mnemonic-derived key. */
async function exportShareBackup(share, mnemonic, meta, createdAtMs = Date.now()) {
    const salt = (0, mpc_bytes_js_1.randomBytes)(SALT_BYTES);
    const key = await deriveBackupKey(mnemonic, salt);
    const cipher = await sealBytes(share, key, shareAad(meta));
    return {
        version: exports.BACKUP_VERSION,
        account: meta.account,
        group_pubkey: meta.groupPubkeyHex.toLowerCase(),
        policy_id: meta.policyId,
        created_at_ms: createdAtMs,
        salt: (0, mpc_bytes_js_1.bytesToBase64)(salt),
        cipher,
    };
}
/** Decrypt a backup back to the client share. */
async function importShareBackup(backup, mnemonic) {
    if (backup.version !== exports.BACKUP_VERSION) {
        (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", `unsupported backup version ${backup.version}`);
    }
    const salt = (0, mpc_bytes_js_1.base64ToBytes)(backup.salt);
    const key = await deriveBackupKey(mnemonic, salt);
    return openBytes(backup.cipher, key, shareAad({
        account: backup.account,
        groupPubkeyHex: backup.group_pubkey,
        policyId: backup.policy_id,
    }));
}
/** True when `mnemonic` can open `backup`. Never throws. */
async function verifyShareBackup(backup, mnemonic) {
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
async function rotateBackupMnemonic(backup, oldMnemonic, newMnemonic, createdAtMs = Date.now()) {
    const share = await importShareBackup(backup, oldMnemonic);
    const meta = {
        account: backup.account,
        groupPubkeyHex: backup.group_pubkey,
        policyId: backup.policy_id,
    };
    return exportShareBackup(share, newMnemonic, meta, createdAtMs);
}
/** Create a backup kit with `copies` independently-salted backups (min 2). */
async function createBackupSet(share, mnemonic, meta, copies = 2, createdAtMs = Date.now()) {
    if (!Number.isInteger(copies) || copies < 2) {
        (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "a backup kit requires at least two copies");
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
async function verifyBackupSet(set, mnemonic) {
    let valid = 0;
    for (const backup of set.backups) {
        if (await verifyShareBackup(backup, mnemonic))
            valid += 1;
    }
    return { ok: valid === set.backups.length, valid, total: set.backups.length };
}
/** Serialize a kit for storage (contains ciphertext only, never the share). */
function encodeBackupSet(set) {
    return JSON.stringify(set);
}
/** Parse and validate a stored kit. */
function decodeBackupSet(raw) {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        }
        catch {
            (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "backup kit is not valid JSON");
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
        (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "backup kit is missing required fields or copies");
    }
    return o;
}
/** Additional authenticated data binding a sealed share to its account/group. */
function shareAad(meta) {
    return (0, mpc_bytes_js_1.concatBytes)([
        AAD_DOMAIN,
        mpc_bytes_js_1.UTF8.encode(meta.account),
        mpc_bytes_js_1.UTF8.encode("|"),
        mpc_bytes_js_1.UTF8.encode(meta.groupPubkeyHex.toLowerCase()),
        mpc_bytes_js_1.UTF8.encode("|"),
        mpc_bytes_js_1.UTF8.encode(meta.policyId),
    ]);
}
function requireSubtle() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "WebCrypto SubtleCrypto is required for MPC backups");
    return subtle;
}
//# sourceMappingURL=mpc-backup.js.map