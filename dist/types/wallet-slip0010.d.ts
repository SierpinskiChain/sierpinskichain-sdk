export declare const HARDENED = 2147483648;
export declare const COIN_TYPE = 709;
export declare const ADDRESS_LEN = 15;
export interface HdKey {
    readonly privateKey: Uint8Array;
    readonly chainCode: Uint8Array;
}
/** Derive the master key from a 64-byte seed (SLIP-0010 spec). */
export declare function masterFromSeed(seed: Uint8Array): HdKey;
/**
 * Derive a hardened child key.  The HARDENED flag is added automatically.
 * SLIP-0010 ed25519 only supports hardened derivation.
 */
export declare function deriveChild(parent: HdKey, index: number): HdKey;
/** Derive key at m/44'/709'/0'/0'/index'. */
export declare function derivePath(seed: Uint8Array, index: number): HdKey;
/** Return the 32-byte compressed public key for an HdKey. */
export declare function toPublicKeyBytes(key: HdKey): Uint8Array;
/** Sign a message with an HdKey. Returns 64-byte signature. */
export declare function sign(key: HdKey, message: Uint8Array): Uint8Array;
/** Verify an ed25519 signature. */
export declare function verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean;
/**
 * Compute the Sierpinski v1 address: Base58 of Blake3(pubkey)[0..10] + ".sp"
 * (12 chars, ~80-bit space). Kept for the dual-accept window.
 * e.g. "AGjXpZq4RmTf.sp"
 */
export declare function toAddress(key: HdKey): string;
/**
 * Legacy v1 address for raw 32-byte public key material:
 * `Base58(Blake3(pubkey)[0..10])` truncated to 12 chars, plus `.sp`.
 */
export declare function pubkeyToAddressV1(pubkey: Uint8Array): string;
/** v2 address body length (22 Base58 chars, 128-bit space). */
export declare const V2_ADDRESS_LEN = 22;
/**
 * Compute the Sierpinski v2 address:
 * `Base58(Blake3("sierpinski-address-v2" || pubkey)[0..16])`, normalised to
 * exactly 22 characters with base58 `1` padding, plus ".sp" (25 chars total).
 *
 * Must match `address.pubkeyToAddressV2` in the Zig node byte-for-byte.
 */
export declare function toAddressV2(key: HdKey): string;
/** v2 address for raw 32-byte public key material (cross-language KAT hook). */
export declare function pubkeyToAddressV2(pubkey: Uint8Array): string;
/** Address format used for newly created accounts. */
export type AddressVersion = 1 | 2 | 3;
export interface AddressAliases {
    /** Legacy 15-character address. */
    v1: string;
    /** Current 25-character address. */
    v2: string;
}
/**
 * Both addresses for one public key. The same key controls both, so a dApp can
 * keep a v1-era session valid after the user upgrades to v2.
 */
export declare function addressAliases(pubkey: Uint8Array): AddressAliases;
/** 1 for a 15-char legacy address, 2 for 25 chars, 3 for 47, null if malformed. */
export declare function addressVersionOf(addr: string): AddressVersion | null;
/** Derive the address for `key` at the requested width (v1/v2 only). */
export declare function toAddressVersioned(key: HdKey, version: AddressVersion): string;
/** True for a well-formed v1 (15), v2 (25) or v3 (47) `.sp` address. */
export declare function isValidAddress(addr: string): boolean;
/** Stretch 16-byte entropy to a 64-byte seed (matches Zig wallet). */
export declare function seedFromEntropy(entropy: Uint8Array): Uint8Array;
//# sourceMappingURL=wallet-slip0010.d.ts.map