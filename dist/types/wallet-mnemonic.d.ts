/** Encode 16 bytes of entropy as 16 mnemonic words. */
export declare function entropyToMnemonic(entropy: Uint8Array): string[];
/**
 * Decode 16 mnemonic words back to 16 bytes of entropy.
 * Returns null if any word is not in the list.
 */
export declare function mnemonicToEntropy(words: string[]): Uint8Array | null;
/** Deterministic checksum word for `entropy` (must match the Zig wallet). */
export declare function mnemonicChecksumWord(entropy: Uint8Array): string;
/** Encode 16 bytes of entropy as 17 words: 16 legacy words plus a checksum. */
export declare function entropyToMnemonicChecked(entropy: Uint8Array): string[];
/**
 * Decode a mnemonic of either 16 (legacy) or 17 (checksummed) words.
 * Returns null on an unknown word or a checksum mismatch.
 */
export declare function mnemonicToEntropyAny(words: string[]): Uint8Array | null;
/** Generate 16 bytes of random entropy using the platform CSPRNG. */
export declare function generateEntropy(): Uint8Array;
//# sourceMappingURL=wallet-mnemonic.d.ts.map