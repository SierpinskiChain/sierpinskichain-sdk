"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HdWallet = void 0;
/**
 * HdWallet — high-level wallet class.
 *
 * Mirrors the Zig HdWallet API; all key derivation is deterministic.
 * Mnemonics and addresses are byte-for-byte compatible with the Zig wallet.
 */
const wallet_slip0010_js_1 = require("./wallet-slip0010.js");
const wallet_mnemonic_js_1 = require("./wallet-mnemonic.js");
const bip39_js_1 = require("./bip39.js");
const wallet_transaction_js_1 = require("./wallet-transaction.js");
const wallet_pq_js_1 = require("./wallet-pq.js");
const MAX_ACCOUNTS = 64;
class HdWallet {
    #entropy;
    #keys = new Map();
    /** Derived ML-DSA keys for v3 accounts (cached: keygen is expensive). */
    #pqKeys = new Map();
    #nonce = 0n;
    #seedFormat;
    /** Never persisted: the BIP39 passphrase is supplied at unlock time. */
    #bip39Passphrase;
    /** Cached derived seed (or a pre-derived seed restored from an encrypted vault). */
    #seedCache;
    /**
     * Address width for this wallet. Defaults to **v3** (44 chars + `.sp`,
     * 256-bit, algorithm-tagged, hybrid Ed25519 ‖ ML-DSA-65). Use
     * `fromEntropyVersioned(..., 1 | 2)` to create legacy/dual-accept wallets.
     */
    #addressVersion = 3;
    constructor(entropy, version = 3, seedFormat = "legacy-sp-v1", bip39Passphrase = "") {
        this.#entropy = entropy;
        this.#addressVersion = version;
        this.#seedFormat = seedFormat;
        this.#bip39Passphrase = bip39Passphrase;
    }
    /** Address width used for derivation and signing (1 = 12 chars, 2 = 22). */
    get addressVersion() {
        return this.#addressVersion;
    }
    /** Seed derivation format for this wallet. */
    get seedFormat() {
        return this.#seedFormat;
    }
    get isBip39() {
        return this.#seedFormat === "bip39";
    }
    // ── Factories ───────────────────────────────────────────────────────────────
    /** Create a new wallet. Defaults to BIP39 (12 words, 128-bit). */
    static generate(version = 3) {
        return HdWallet.generateBip39(version);
    }
    /** Create a new legacy-format wallet (16 words + 17th checksum). */
    static generateLegacy(version = 3) {
        return new HdWallet((0, wallet_mnemonic_js_1.generateEntropy)(), version, "legacy-sp-v1");
    }
    /**
     * Create a new BIP39 wallet (12 words / 128-bit by default). Phase 2 helper;
     * the default `generate()` still creates a legacy wallet until the UI switch.
     */
    static generateBip39(version = 3, entropyBytes = 16, passphrase = "") {
        const entropy = crypto.getRandomValues(new Uint8Array(entropyBytes));
        return HdWallet.fromBip39Entropy(entropy, version, passphrase);
    }
    /**
     * Restore a wallet from any supported mnemonic: 16/17-word legacy (custom
     * list) or 12/15/18/21/24-word BIP39. The format is detected and recorded.
     * Returns null if no format validates.
     */
    static fromMnemonic(words, version = 3, passphrase = "") {
        const legacy = (0, wallet_mnemonic_js_1.mnemonicToEntropyAny)(words);
        if (legacy)
            return new HdWallet(legacy, version, "legacy-sp-v1");
        const entropy = (0, bip39_js_1.mnemonicToEntropyBip39)(words.join(" "));
        if (entropy)
            return new HdWallet(entropy, version, "bip39", passphrase);
        return null;
    }
    /** Restore a BIP39 wallet explicitly (12/15/18/21/24 words). */
    static fromBip39Mnemonic(words, version = 3, passphrase = "") {
        const entropy = (0, bip39_js_1.mnemonicToEntropyBip39)(words.join(" "));
        if (!entropy)
            return null;
        return new HdWallet(entropy, version, "bip39", passphrase);
    }
    /** Create a wallet from raw 16-byte legacy entropy. */
    static fromEntropy(entropy, version = 3) {
        if (entropy.length !== 16)
            throw new RangeError("entropy must be 16 bytes");
        return new HdWallet(new Uint8Array(entropy), version, "legacy-sp-v1");
    }
    /** Create a wallet from raw BIP39 entropy (16/20/24/28/32 bytes). */
    static fromBip39Entropy(entropy, version = 3, passphrase = "") {
        if (![16, 20, 24, 28, 32].includes(entropy.length)) {
            throw new RangeError("BIP39 entropy must be 16, 20, 24, 28 or 32 bytes");
        }
        return new HdWallet(new Uint8Array(entropy), version, "bip39", passphrase);
    }
    /**
     * Restore from a pre-derived 64-byte seed plus the entropy used for the
     * mnemonic display. Used by encrypted vaults so a BIP39 passphrase need not
     * be stored or re-entered on every unlock.
     */
    static fromSeed(seed, entropy, seedFormat, version = 3) {
        if (seed.length !== 64)
            throw new RangeError("seed must be 64 bytes");
        const wallet = new HdWallet(new Uint8Array(entropy), version, seedFormat);
        wallet.#seedCache = new Uint8Array(seed);
        return wallet;
    }
    // ── Mnemonic ─────────────────────────────────────────────────────────────
    /** Return the wallet's mnemonic words (BIP39 or legacy according to format). */
    get mnemonicWords() {
        if (this.#seedFormat === "bip39")
            return (0, bip39_js_1.entropyToMnemonicBip39)(this.#entropy).split(" ");
        return (0, wallet_mnemonic_js_1.entropyToMnemonic)(this.#entropy);
    }
    /** Return the mnemonic as a space-separated string. */
    get mnemonic() {
        return this.mnemonicWords.join(" ");
    }
    /**
     * Return the recommended backup phrase: the 17-word checksummed form for
     * legacy wallets, or the BIP39 phrase (which has its own checksum).
     */
    get checkedMnemonicWords() {
        if (this.#seedFormat === "bip39")
            return this.mnemonicWords;
        return (0, wallet_mnemonic_js_1.entropyToMnemonicChecked)(this.#entropy);
    }
    /** Return the recommended backup phrase as a string. */
    get checkedMnemonic() {
        return this.checkedMnemonicWords.join(" ");
    }
    // ── Key/address derivation ────────────────────────────────────────────────
    #seed() {
        if (this.#seedCache)
            return this.#seedCache;
        let seed;
        if (this.#seedFormat === "bip39") {
            seed = (0, bip39_js_1.mnemonicToSeedBip39)((0, bip39_js_1.entropyToMnemonicBip39)(this.#entropy), this.#bip39Passphrase);
        }
        else {
            seed = (0, wallet_slip0010_js_1.seedFromEntropy)(this.#entropy);
        }
        this.#seedCache = seed;
        return seed;
    }
    /** The derived 64-byte seed (a copy). Do not log or persist in plaintext. */
    get seed() {
        return new Uint8Array(this.#seed());
    }
    /** Derive (and cache) the HD key for account `index`. */
    deriveAccount(index) {
        if (index >= MAX_ACCOUNTS)
            throw new RangeError(`index ${index} exceeds MAX_ACCOUNTS`);
        if (this.#keys.has(index))
            return this.#keys.get(index);
        const seed = this.#seed();
        const key = (0, wallet_slip0010_js_1.derivePath)(seed, index);
        this.#keys.set(index, key);
        return key;
    }
    /** Derive (and cache) the ML-DSA key for account `index` (v3 wallets). */
    #pqKey(index) {
        const cached = this.#pqKeys.get(index);
        if (cached)
            return cached;
        const pq = (0, wallet_pq_js_1.derivePqKey)(this.deriveAccount(index));
        this.#pqKeys.set(index, pq);
        return pq;
    }
    /** Full public key for an account: Ed25519 (v1/v2) or Ed25519‖ML-DSA (v3). */
    #publicKeyBytes(index) {
        const edPk = (0, wallet_slip0010_js_1.toPublicKeyBytes)(this.deriveAccount(index));
        if (this.#addressVersion !== 3)
            return edPk;
        const pqPk = this.#pqKey(index).publicKey;
        const out = new Uint8Array(edPk.length + pqPk.length);
        out.set(edPk, 0);
        out.set(pqPk, edPk.length);
        return out;
    }
    /** Address for account `index` at this wallet's configured width. */
    #addressFor(index) {
        if (this.#addressVersion === 3) {
            return (0, wallet_pq_js_1.addressV3)(wallet_pq_js_1.PQ_ALG.hybridEd25519Mldsa65, this.#publicKeyBytes(index));
        }
        const key = this.deriveAccount(index);
        return this.#addressVersion === 2 ? (0, wallet_slip0010_js_1.toAddressV2)(key) : (0, wallet_slip0010_js_1.toAddress)(key);
    }
    /** Return the .sp address for account `index`. */
    address(index) {
        return this.#addressFor(index);
    }
    /** Return the hex-encoded public key for account `index`. */
    publicKey(index) {
        return Array.from(this.#publicKeyBytes(index), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    // ── Signing ──────────────────────────────────────────────────────────────────
    /**
     * Sign a transfer from account `fromIndex` to `toAddress`.
     * Returns a SignedTx ready to submit to `SierpinskiClient.sendTransaction()`.
     *
     * Pass `{ version: 2, chainId }` to produce the chain-bound v2 preimage. This
     * is required whenever `to` (or the wallet's own address) is a 25-char v2
     * address: the legacy preimage is fixed at 15 bytes per address and would
     * truncate it. Without options the signature stays legacy for compatibility.
     */
    sign(fromIndex, to, amount, opts = {}) {
        const key = this.deriveAccount(fromIndex);
        const from = this.#addressFor(fromIndex);
        this.#nonce++;
        if (this.#addressVersion === 3) {
            const pq = (0, wallet_pq_js_1.signTransferPq)(key, from, to, amount, this.#nonce, { chainId: opts.chainId });
            return {
                from: pq.from,
                to: pq.to,
                amount: pq.amount,
                nonce: pq.nonce,
                signature: pq.signature,
                pubkey: pq.pubkey,
                sig_version: pq.sig_version,
                alg: pq.alg,
            };
        }
        return (0, wallet_transaction_js_1.signTransaction)(key, from, to, amount, this.#nonce, opts);
    }
    // ── Estimation ─────────────────────────────────────────────────────────────
    /**
     * Estimate fee for a transfer (placeholder — returns a fixed fee until
     * the node exposes fee estimation via RPC).
     */
    estimateFee(_amount) {
        return 1000n; // 1000 micro-SPC minimum fee
    }
    // ── Serialization ─────────────────────────────────────────────────────────
    /** Export mnemonic as newline-terminated space-separated words (wallet file format). */
    toFileString() {
        return this.mnemonicWords.join(" ") + "\n";
    }
    /** Parse a wallet file string back into an HdWallet (legacy or BIP39). */
    static fromFileString(content) {
        const words = content.trim().split(/\s+/);
        return HdWallet.fromMnemonic(words);
    }
}
exports.HdWallet = HdWallet;
//# sourceMappingURL=wallet-core.js.map