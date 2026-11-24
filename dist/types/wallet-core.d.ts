import type { HdKey } from "./wallet-slip0010.js";
import type { AddressVersion } from "./wallet-slip0010.js";
import type { SignedTx } from "./wallet-transaction.js";
export declare class HdWallet {
    #private;
    private constructor();
    /** Address width used for derivation and signing (1 = 12 chars, 2 = 22). */
    get addressVersion(): AddressVersion;
    /** Create a new random wallet. `version` selects the address width (default 2). */
    static generate(version?: AddressVersion): HdWallet;
    /**
     * Restore a wallet from a 16-word (legacy) or 17-word (checksummed) mnemonic.
     * Returns null if any word is invalid or the checksum does not match (P18-T13).
     */
    static fromMnemonic(words: string[], version?: AddressVersion): HdWallet | null;
    /** Create a wallet from raw 16-byte entropy. */
    static fromEntropy(entropy: Uint8Array, version?: AddressVersion): HdWallet;
    /** Return the 16-word mnemonic for this wallet. */
    get mnemonicWords(): string[];
    /** Return the mnemonic as a space-separated string. */
    get mnemonic(): string;
    /** Return the checksummed 17-word mnemonic (recommended for new backups). */
    get checkedMnemonicWords(): string[];
    /** Return the checksummed mnemonic as a space-separated string. */
    get checkedMnemonic(): string;
    /** Derive (and cache) the HD key for account `index`. */
    deriveAccount(index: number): HdKey;
    /** Return the .sp address for account `index`. */
    address(index: number): string;
    /** Return the hex-encoded public key for account `index`. */
    publicKey(index: number): string;
    /**
     * Sign a transfer from account `fromIndex` to `toAddress`.
     * Returns a SignedTx ready to submit to `SierpinskiClient.sendTransaction()`.
     */
    sign(fromIndex: number, to: string, amount: bigint): SignedTx;
    /**
     * Estimate fee for a transfer (placeholder — returns a fixed fee until
     * the node exposes fee estimation via RPC).
     */
    estimateFee(_amount: bigint): bigint;
    /** Export mnemonic as newline-terminated space-separated words (wallet file format). */
    toFileString(): string;
    /** Parse a wallet file string back into an HdWallet. */
    static fromFileString(content: string): HdWallet | null;
}
//# sourceMappingURL=wallet-core.d.ts.map