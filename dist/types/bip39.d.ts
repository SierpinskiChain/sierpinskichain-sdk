export { BIP39_WORDLIST, BIP39_WORD_COUNT, bip39WordIndex } from "./bip39-wordlist.js";
export declare const BIP39_MAX_MNEMONIC_WORDS = 24;
export declare const BIP39_SEED_LEN = 64;
export declare const BIP39_PBKDF2_ROUNDS = 2048;
/** Encode entropy (16/20/24/28/32 bytes) as a BIP39 English mnemonic. */
export declare function entropyToMnemonicBip39(entropy: Uint8Array): string;
/** Decode a BIP39 English mnemonic, verifying the checksum. Returns null on failure. */
export declare function mnemonicToEntropyBip39(mnemonic: string): Uint8Array | null;
export declare function isValidBip39Mnemonic(mnemonic: string): boolean;
/**
 * BIP39 seed. The mnemonic is validated first; the passphrase is optional and
 * never stored. Non-ASCII input is NFKD-normalised per BIP39.
 */
export declare function mnemonicToSeedBip39(mnemonic: string, passphrase?: string): Uint8Array;
//# sourceMappingURL=bip39.d.ts.map