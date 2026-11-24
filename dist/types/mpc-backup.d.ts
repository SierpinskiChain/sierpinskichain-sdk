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
/** Additional authenticated data binding a sealed share to its account/group. */
export declare function shareAad(meta: ShareBackupMeta): Uint8Array;
//# sourceMappingURL=mpc-backup.d.ts.map