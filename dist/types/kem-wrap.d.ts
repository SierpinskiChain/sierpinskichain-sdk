export declare const KEM_WRAP_VERSION = 1;
export declare const KEM_ID_MLKEM768 = 1;
export declare const EK_LEN = 1184;
export declare const CT_LEN = 1088;
export declare const NONCE_LEN = 12;
export declare const TAG_LEN = 16;
export declare const HEADER_LEN = 8;
export declare const OVERHEAD: number;
/** ML-KEM-768 keygen seed length (d ‖ z). */
export declare const KEYGEN_SEED_LEN = 64;
export interface KemKeyPair {
    publicKey: Uint8Array;
    secretKey: Uint8Array;
}
/** Deterministic keypair for tests / reproducible provisioning. */
export declare function generateKemKeyPair(seed?: Uint8Array): KemKeyPair;
/** Plaintext length declared by a well-formed envelope, or null. */
export declare function envelopePlaintextLen(envelope: Uint8Array): number | null;
export declare function envelopeLen(plaintextLen: number): number;
/** Wrap `plaintext` to an ML-KEM-768 public key (1184 bytes). */
export declare function wrapSecret(recipientPk: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>;
/** Unwrap an envelope with the recipient ML-KEM-768 secret key. */
export declare function unwrapSecret(recipientSk: Uint8Array, envelope: Uint8Array): Promise<Uint8Array>;
/** Move a wrapped secret to a new recipient without exposing it outside-process. */
export declare function rewrapSecret(oldSk: Uint8Array, newPk: Uint8Array, envelope: Uint8Array): Promise<Uint8Array>;
export declare function bytesToBase64(bytes: Uint8Array): string;
export declare function base64ToBytes(b64: string): Uint8Array;
//# sourceMappingURL=kem-wrap.d.ts.map