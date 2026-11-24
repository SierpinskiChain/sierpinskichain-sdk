"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BIP39_PBKDF2_ROUNDS = exports.BIP39_SEED_LEN = exports.BIP39_MAX_MNEMONIC_WORDS = exports.bip39WordIndex = exports.BIP39_WORD_COUNT = exports.BIP39_WORDLIST = void 0;
exports.entropyToMnemonicBip39 = entropyToMnemonicBip39;
exports.mnemonicToEntropyBip39 = mnemonicToEntropyBip39;
exports.isValidBip39Mnemonic = isValidBip39Mnemonic;
exports.mnemonicToSeedBip39 = mnemonicToSeedBip39;
/**
 * BIP39 mnemonic and seed derivation (English wordlist).
 *
 * Phase 1 of `docs/mnemonic-design.md`: a pure module, not yet wired into the
 * default wallet flow. Existing wallets keep the legacy derivation
 * (`seedFromEntropy` in wallet-slip0010.ts); do not mix the two.
 *
 * BIP39 seed = PBKDF2-HMAC-SHA512(NFKD(mnemonic), "mnemonic" + NFKD(passphrase),
 * 2048 rounds, 64 bytes). The optional passphrase is never stored.
 */
const pbkdf2_1 = require("@noble/hashes/pbkdf2");
const sha256_1 = require("@noble/hashes/sha256");
const sha512_1 = require("@noble/hashes/sha512");
const bip39_wordlist_js_1 = require("./bip39-wordlist.js");
var bip39_wordlist_js_2 = require("./bip39-wordlist.js");
Object.defineProperty(exports, "BIP39_WORDLIST", { enumerable: true, get: function () { return bip39_wordlist_js_2.BIP39_WORDLIST; } });
Object.defineProperty(exports, "BIP39_WORD_COUNT", { enumerable: true, get: function () { return bip39_wordlist_js_2.BIP39_WORD_COUNT; } });
Object.defineProperty(exports, "bip39WordIndex", { enumerable: true, get: function () { return bip39_wordlist_js_2.bip39WordIndex; } });
exports.BIP39_MAX_MNEMONIC_WORDS = 24;
exports.BIP39_SEED_LEN = 64;
exports.BIP39_PBKDF2_ROUNDS = 2048;
const VALID_ENTROPY_BYTES = new Set([16, 20, 24, 28, 32]);
const VALID_WORD_COUNTS = new Set([12, 15, 18, 21, 24]);
function readBits(bytes, start, count) {
    let value = 0;
    for (let i = 0; i < count; i++) {
        const pos = start + i;
        value = (value << 1) | ((bytes[pos >> 3] >> (7 - (pos & 7))) & 1);
    }
    return value;
}
function writeBits(bytes, start, count, value) {
    for (let i = 0; i < count; i++) {
        const bit = (value >> (count - 1 - i)) & 1;
        if (bit) {
            const pos = start + i;
            bytes[pos >> 3] |= 1 << (7 - (pos & 7));
        }
    }
}
/** Encode entropy (16/20/24/28/32 bytes) as a BIP39 English mnemonic. */
function entropyToMnemonicBip39(entropy) {
    if (!VALID_ENTROPY_BYTES.has(entropy.length)) {
        throw new RangeError(`entropy must be 16, 20, 24, 28 or 32 bytes, got ${entropy.length}`);
    }
    const entBits = entropy.length * 8;
    const csBits = entBits / 32;
    const wordCount = (entBits + csBits) / 11;
    const checksum = (0, sha256_1.sha256)(entropy);
    const bits = new Uint8Array(entropy.length + 1);
    bits.set(entropy);
    bits[entropy.length] = checksum[0];
    const words = [];
    for (let i = 0; i < wordCount; i++) {
        words.push(bip39_wordlist_js_1.BIP39_WORDLIST[readBits(bits, i * 11, 11)]);
    }
    return words.join(" ");
}
/** Decode a BIP39 English mnemonic, verifying the checksum. Returns null on failure. */
function mnemonicToEntropyBip39(mnemonic) {
    const words = mnemonic.trim().split(/\s+/).filter(Boolean);
    if (!VALID_WORD_COUNTS.has(words.length))
        return null;
    const totalBits = words.length * 11;
    const entBits = (totalBits * 32) / 33;
    const csBits = totalBits - entBits;
    const entBytes = entBits / 8;
    const bits = new Uint8Array(Math.ceil(totalBits / 8));
    for (let i = 0; i < words.length; i++) {
        const idx = (0, bip39_wordlist_js_1.bip39WordIndex)(words[i]);
        if (idx < 0)
            return null;
        writeBits(bits, i * 11, 11, idx);
    }
    const entropy = bits.slice(0, entBytes);
    const hash = (0, sha256_1.sha256)(entropy);
    for (let i = 0; i < csBits; i++) {
        const expected = (hash[0] >> (7 - i)) & 1;
        const actual = (bits[entBytes] >> (7 - i)) & 1;
        if (expected !== actual)
            return null;
    }
    return entropy;
}
function isValidBip39Mnemonic(mnemonic) {
    return mnemonicToEntropyBip39(mnemonic) !== null;
}
/**
 * BIP39 seed. The mnemonic is validated first; the passphrase is optional and
 * never stored. Non-ASCII input is NFKD-normalised per BIP39.
 */
function mnemonicToSeedBip39(mnemonic, passphrase = "") {
    const entropy = mnemonicToEntropyBip39(mnemonic);
    if (!entropy)
        throw new Error("invalid BIP39 mnemonic (unknown word or checksum mismatch)");
    const password = new TextEncoder().encode(mnemonic.normalize("NFKD"));
    const salt = new TextEncoder().encode(`mnemonic${passphrase}`.normalize("NFKD"));
    return (0, pbkdf2_1.pbkdf2)(sha512_1.sha512, password, salt, { c: exports.BIP39_PBKDF2_ROUNDS, dkLen: exports.BIP39_SEED_LEN });
}
//# sourceMappingURL=bip39.js.map