"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entropyToMnemonic = entropyToMnemonic;
exports.mnemonicToEntropy = mnemonicToEntropy;
exports.mnemonicChecksumWord = mnemonicChecksumWord;
exports.entropyToMnemonicChecked = entropyToMnemonicChecked;
exports.mnemonicToEntropyAny = mnemonicToEntropyAny;
exports.generateEntropy = generateEntropy;
/**
 * Mnemonic encoding/decoding.
 * 16 random bytes → 16 words (one word per byte, index into WORD_LIST).
 * Fully interoperable with the Zig wallet implementation.
 *
 * P18-T13: the legacy 16-word form has no redundancy, so a single mistyped
 * word silently restores a *different* wallet. `entropyToMnemonicChecked`
 * appends a 17th checksum word (Blake3 over a domain separator + entropy) and
 * `mnemonicToEntropyAny` verifies it. 16-word mnemonics remain accepted.
 */
const blake3_1 = require("@noble/hashes/blake3");
const wallet_wordlist_js_1 = require("./wallet-wordlist.js");
const CHECK_DOMAIN = new TextEncoder().encode("sp-mnemonic-check/1");
/** Encode 16 bytes of entropy as 16 mnemonic words. */
function entropyToMnemonic(entropy) {
    if (entropy.length !== wallet_wordlist_js_1.ENTROPY_BYTES) {
        throw new RangeError(`entropy must be ${wallet_wordlist_js_1.ENTROPY_BYTES} bytes, got ${entropy.length}`);
    }
    return Array.from(entropy, (b) => wallet_wordlist_js_1.WORD_LIST[b]);
}
/**
 * Decode 16 mnemonic words back to 16 bytes of entropy.
 * Returns null if any word is not in the list.
 */
function mnemonicToEntropy(words) {
    if (words.length !== wallet_wordlist_js_1.MNEMONIC_WORDS)
        return null;
    const entropy = new Uint8Array(wallet_wordlist_js_1.ENTROPY_BYTES);
    for (let i = 0; i < wallet_wordlist_js_1.MNEMONIC_WORDS; i++) {
        const idx = (0, wallet_wordlist_js_1.wordIndex)(words[i] ?? "");
        if (idx < 0)
            return null;
        entropy[i] = idx;
    }
    return entropy;
}
/** Deterministic checksum word for `entropy` (must match the Zig wallet). */
function mnemonicChecksumWord(entropy) {
    if (entropy.length !== wallet_wordlist_js_1.ENTROPY_BYTES) {
        throw new RangeError(`entropy must be ${wallet_wordlist_js_1.ENTROPY_BYTES} bytes, got ${entropy.length}`);
    }
    const input = new Uint8Array(CHECK_DOMAIN.length + wallet_wordlist_js_1.ENTROPY_BYTES);
    input.set(CHECK_DOMAIN, 0);
    input.set(entropy, CHECK_DOMAIN.length);
    const digest = (0, blake3_1.blake3)(input);
    return wallet_wordlist_js_1.WORD_LIST[digest[0]];
}
/** Encode 16 bytes of entropy as 17 words: 16 legacy words plus a checksum. */
function entropyToMnemonicChecked(entropy) {
    return [...entropyToMnemonic(entropy), mnemonicChecksumWord(entropy)];
}
/**
 * Decode a mnemonic of either 16 (legacy) or 17 (checksummed) words.
 * Returns null on an unknown word or a checksum mismatch.
 */
function mnemonicToEntropyAny(words) {
    if (words.length !== wallet_wordlist_js_1.MNEMONIC_WORDS && words.length !== wallet_wordlist_js_1.MNEMONIC_WORDS_CHECKED) {
        return null;
    }
    const entropy = mnemonicToEntropy(words.slice(0, wallet_wordlist_js_1.MNEMONIC_WORDS));
    if (!entropy)
        return null;
    if (words.length === wallet_wordlist_js_1.MNEMONIC_WORDS_CHECKED) {
        if (mnemonicChecksumWord(entropy) !== words[wallet_wordlist_js_1.MNEMONIC_WORDS])
            return null;
    }
    return entropy;
}
/** Generate 16 bytes of random entropy using the platform CSPRNG. */
function generateEntropy() {
    return crypto.getRandomValues(new Uint8Array(wallet_wordlist_js_1.ENTROPY_BYTES));
}
//# sourceMappingURL=wallet-mnemonic.js.map