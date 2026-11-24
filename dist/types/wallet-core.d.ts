import type { HdKey } from "./wallet-slip0010.js";
import type { AddressVersion } from "./wallet-slip0010.js";
import type { SignedTx, SignOptions } from "./wallet-transaction.js";
/**
 * How a wallet's 64-byte seed is derived from its mnemonic.
 *
 * - `legacy-sp-v1`: `HMAC-SHA512("Sierpinski seed v1", 16-byte entropy)`.
 *   Existing wallets MUST keep this; changing it changes every address.
 * - `bip39`: `PBKDF2-HMAC-SHA512(NFKD(mnemonic), "mnemonic"+passphrase, 2048)`.
 */
export type SeedFormat = "legacy-sp-v1" | "bip39";
export declare class HdWallet {
    #private;
    private constructor();
    /** Address width used for derivation and signing (1 = 12 chars, 2 = 22). */
    get addressVersion(): AddressVersion;
    /** Seed derivation format for this wallet. */
    get seedFormat(): SeedFormat;
    get isBip39(): boolean;
    /** Create a new wallet. Defaults to BIP39 (12 words, 128-bit). */
    static generate(version?: AddressVersion): HdWallet;
    /** Create a new legacy-format wallet (16 words + 17th checksum). */
    static generateLegacy(version?: AddressVersion): HdWallet;
    /**
     * Create a new BIP39 wallet (12 words / 128-bit by default). Phase 2 helper;
     * the default `generate()` still creates a legacy wallet until the UI switch.
     */
    static generateBip39(version?: AddressVersion, entropyBytes?: 16 | 20 | 24 | 28 | 32, passphrase?: string): HdWallet;
    /**
     * Restore a wallet from any supported mnemonic: 16/17-word legacy (custom
     * list) or 12/15/18/21/24-word BIP39. The format is detected and recorded.
     * Returns null if no format validates.
     */
    static fromMnemonic(words: string[], version?: AddressVersion, passphrase?: string): HdWallet | null;
    /** Restore a BIP39 wallet explicitly (12/15/18/21/24 words). */
    static fromBip39Mnemonic(words: string[], version?: AddressVersion, passphrase?: string): HdWallet | null;
    /** Create a wallet from raw 16-byte legacy entropy. */
    static fromEntropy(entropy: Uint8Array, version?: AddressVersion): HdWallet;
    /** Create a wallet from raw BIP39 entropy (16/20/24/28/32 bytes). */
    static fromBip39Entropy(entropy: Uint8Array, version?: AddressVersion, passphrase?: string): HdWallet;
    /**
     * Restore from a pre-derived 64-byte seed plus the entropy used for the
     * mnemonic display. Used by encrypted vaults so a BIP39 passphrase need not
     * be stored or re-entered on every unlock.
     */
    static fromSeed(seed: Uint8Array, entropy: Uint8Array, seedFormat: SeedFormat, version?: AddressVersion): HdWallet;
    /** Return the wallet's mnemonic words (BIP39 or legacy according to format). */
    get mnemonicWords(): string[];
    /** Return the mnemonic as a space-separated string. */
    get mnemonic(): string;
    /**
     * Return the recommended backup phrase: the 17-word checksummed form for
     * legacy wallets, or the BIP39 phrase (which has its own checksum).
     */
    get checkedMnemonicWords(): string[];
    /** Return the recommended backup phrase as a string. */
    get checkedMnemonic(): string;
    /** The derived 64-byte seed (a copy). Do not log or persist in plaintext. */
    get seed(): Uint8Array;
    /** Derive (and cache) the HD key for account `index`. */
    deriveAccount(index: number): HdKey;
    /** Return the .sp address for account `index`. */
    address(index: number): string;
    /** Return the hex-encoded public key for account `index`. */
    publicKey(index: number): string;
    /**
     * Sign a transfer from account `fromIndex` to `toAddress`.
     * Returns a SignedTx ready to submit to `SierpinskiClient.sendTransaction()`.
     *
     * Pass `{ version: 2, chainId }` to produce the chain-bound v2 preimage. This
     * is required whenever `to` (or the wallet's own address) is a 25-char v2
     * address: the legacy preimage is fixed at 15 bytes per address and would
     * truncate it. Without options the signature stays legacy for compatibility.
     */
    sign(fromIndex: number, to: string, amount: bigint, opts?: SignOptions): SignedTx;
    /**
     * Estimate fee for a transfer (placeholder — returns a fixed fee until
     * the node exposes fee estimation via RPC).
     */
    estimateFee(_amount: bigint): bigint;
    /** Export mnemonic as newline-terminated space-separated words (wallet file format). */
    toFileString(): string;
    /** Parse a wallet file string back into an HdWallet (legacy or BIP39). */
    static fromFileString(content: string): HdWallet | null;
}
//# sourceMappingURL=wallet-core.d.ts.map