export declare const BACKUP_VERSION: 1;
export interface EncryptedShareBlob {
    v: typeof BACKUP_VERSION;
    alg: "AES-256-GCM";
    kdf: "hkdf-sha256";
    /** base64 */
    iv: string;
    /** base64 of ciphertext || GCM tag */
    ct: string;
}
export interface ShareBackup {
    version: typeof BACKUP_VERSION;
    /** `.sp` account the share belongs to. */
    account: string;
    /** Group public key (hex) — the account must derive from it. */
    group_pubkey: string;
    policy_id: string;
    created_at_ms: number;
    /** base64 HKDF salt */
    salt: string;
    cipher: EncryptedShareBlob;
}
export interface ShareBackupMeta {
    account: string;
    groupPubkeyHex: string;
    policyId: string;
}
/** Derive the AES-GCM backup key from a mnemonic + salt (HKDF-SHA256). */
export declare function deriveBackupKey(mnemonic: string, salt: Uint8Array): Promise<CryptoKey>;
/** Seal arbitrary bytes under `key` (AES-256-GCM). */
export declare function sealBytes(plaintext: Uint8Array, key: CryptoKey, aad: Uint8Array): Promise<EncryptedShareBlob>;
/** Open a sealed blob. Fails closed on wrong key or tampered metadata. */
export declare function openBytes(blob: EncryptedShareBlob, key: CryptoKey, aad: Uint8Array): Promise<Uint8Array>;
/** Encrypt the client share under a mnemonic-derived key. */
export declare function exportShareBackup(share: Uint8Array, mnemonic: string, meta: ShareBackupMeta, createdAtMs?: number): Promise<ShareBackup>;
/** Decrypt a backup back to the client share. */
export declare function importShareBackup(backup: ShareBackup, mnemonic: string): Promise<Uint8Array>;
/** True when `mnemonic` can open `backup`. Never throws. */
export declare function verifyShareBackup(backup: ShareBackup, mnemonic: string): Promise<boolean>;
/**
 * Re-seal an existing backup under a new mnemonic (rotation). The address and
 * group key are unchanged — only the backup-encryption key changes.
 */
export declare function rotateBackupMnemonic(backup: ShareBackup, oldMnemonic: string, newMnemonic: string, createdAtMs?: number): Promise<ShareBackup>;
/**
 * Two or more independently-salted encryptions of the same `D1` share. A single
 * backup is a single point of failure (one lost piece of paper, one corrupt
 * file); the kit requires at least two copies.
 */
export interface BackupSet {
    version: 1;
    account: string;
    group_pubkey: string;
    policy_id: string;
    created_at_ms: number;
    backups: ShareBackup[];
}
/** Create a backup kit with `copies` independently-salted backups (min 2). */
export declare function createBackupSet(share: Uint8Array, mnemonic: string, meta: ShareBackupMeta, copies?: number, createdAtMs?: number): Promise<BackupSet>;
/** Verify every copy; `ok` requires all copies to open under `mnemonic`. */
export declare function verifyBackupSet(set: BackupSet, mnemonic: string): Promise<{
    ok: boolean;
    valid: number;
    total: number;
}>;
/** Serialize a kit for storage (contains ciphertext only, never the share). */
export declare function encodeBackupSet(set: BackupSet): string;
/** Parse and validate a stored kit. */
export declare function decodeBackupSet(raw: string | Record<string, unknown>): BackupSet;
/** Additional authenticated data binding a sealed share to its account/group. */
export declare function shareAad(meta: ShareBackupMeta): Uint8Array;
//# sourceMappingURL=mpc-backup.d.ts.map