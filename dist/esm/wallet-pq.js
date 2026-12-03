/**
 * Post-quantum signing for the Sierpinski wallet (P23-T5).
 *
 * Mirrors `zig/src/crypto/pq.zig` and the v3 preimages in `domain.ts`.
 *
 * Key derivation: ML-DSA has no SLIP-0010 lattice path, so we derive a 32-byte
 * seed with HKDF-SHA256 from the Ed25519 HD key. That keeps one mnemonic,
 * deterministic keys, and no new key material to back up.
 *
 * Envelopes:
 *   - hybrid (`sig_version` 3, alg 4/5): Ed25519 ‖ ML-DSA over the same v3
 *     preimage; both halves must verify.
 *   - PQ only (`sig_version` 4, alg 2/3): ML-DSA only, used after sunset.
 */
import { blake3 } from "@noble/hashes/blake3";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { ml_dsa65, ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { base58Encode } from "./base58.js";
import { sign, toPublicKeyBytes, verify as ed25519VerifyImpl } from "./wallet-slip0010.js";
import { contractCallSigningMessage } from "./wallet-transaction.js";
import { SIG_VERSION_V3, SIG_VERSION_V4, transferPreimageV3, } from "./domain.js";
/** Address-registry algorithm IDs (consensus-critical). */
export const PQ_ALG = {
    ed25519: 1,
    mldsa65: 2,
    mldsa87: 3,
    hybridEd25519Mldsa65: 4,
    hybridEd25519Mldsa87: 5,
};
/** v3 address body: 44 Base58 chars + ".sp" = 47. */
export const V3_ADDRESS_LEN = 44;
export const V3_FULL_LEN = V3_ADDRESS_LEN + 3;
const ADDRESS_V3_DOMAIN = "sierpinski-address-v3";
const PQ_KDF_SALT = "sierpinski-pq-mldsa-v1";
const UTF8 = new TextEncoder();
function concat(parts) {
    let total = 0;
    for (const p of parts)
        total += p.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
        out.set(p, off);
        off += p.length;
    }
    return out;
}
function u16le(v) {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, v, true);
    return b;
}
/**
 * v3 address: `Base58(Blake3("sierpinski-address-v3" ‖ alg ‖ u16le(len(pk)) ‖ pk)[0..32])`
 * left-padded with `'1'` to 44 chars, plus `.sp`.
 */
export function addressV3(alg, pk) {
    const digest = blake3(concat([UTF8.encode(ADDRESS_V3_DOMAIN), Uint8Array.of(alg & 0xff), u16le(pk.length), pk]));
    const body = base58Encode(digest).padStart(V3_ADDRESS_LEN, "1");
    return `${body}.sp`;
}
/** True when `addr` is a 47-char v3 `.sp` address. */
export function isV3Address(addr) {
    return addr.length === V3_FULL_LEN && addr.endsWith(".sp");
}
/**
 * Derive the v3 address for an Ed25519 HD key. `hybrid` (default) commits to
 * Ed25519‖ML-DSA; `pq-only` commits to the ML-DSA key alone (post-sunset).
 */
export function pqAccountAddress(key, opts = {}) {
    const mode = opts.mode ?? "hybrid";
    const px = opts.alg ?? "mldsa65";
    const pq = derivePqKey(key, px);
    if (mode === "pq-only") {
        const alg = px === "mldsa87" ? PQ_ALG.mldsa87 : PQ_ALG.mldsa65;
        return { address: addressV3(alg, pq.publicKey), alg };
    }
    const alg = px === "mldsa87" ? PQ_ALG.hybridEd25519Mldsa87 : PQ_ALG.hybridEd25519Mldsa65;
    const pk = concat([toPublicKeyBytes(key), pq.publicKey]);
    return { address: addressV3(alg, pk), alg };
}
/**
 * Deterministically derive an ML-DSA key from an Ed25519 HD key.
 * `info` is the algorithm name so the two parameter sets never share a seed.
 */
export function derivePqKey(key, alg = "mldsa65") {
    const seed = hkdf(sha256, key.privateKey, UTF8.encode(PQ_KDF_SALT), UTF8.encode(alg), 32);
    const kp = alg === "mldsa65" ? ml_dsa65.keygen(seed) : ml_dsa87.keygen(seed);
    return { alg, seed, publicKey: kp.publicKey, secretKey: kp.secretKey };
}
/** Deterministic ML-DSA signature (matches Zig `signer(null)`). */
export function pqSign(alg, msg, secretKey) {
    const signer = alg === "mldsa65" ? ml_dsa65 : ml_dsa87;
    return signer.sign(msg, secretKey, { extraEntropy: false });
}
export function pqVerify(alg, sig, msg, pk) {
    const signer = alg === "mldsa65" ? ml_dsa65 : ml_dsa87;
    try {
        return signer.verify(sig, msg, pk);
    }
    catch {
        return false;
    }
}
function toHex(bytes) {
    let s = "";
    for (const b of bytes)
        s += b.toString(16).padStart(2, "0");
    return s;
}
/**
 * Sign a contract call with a PQ envelope. The node verifies the same UTF-8
 * message as the Ed25519 path: `{contract_sp}|{method}|{args}|{ts}|{nonce}`.
 *
 * A v1/v2 caller can only use `hybrid` (it binds the Ed25519 half); `pq-only`
 * requires the caller address to be v3.
 */
export function signContractCallPq(key, contractSp, method, args, nonce, opts = {}) {
    const ts = opts.timestampMs ?? Date.now();
    const mode = opts.mode ?? "hybrid";
    const px = opts.alg ?? "mldsa65";
    const msg = new TextEncoder().encode(contractCallSigningMessage(contractSp, method, args, ts, nonce));
    const pq = derivePqKey(key, px);
    const edPk = toPublicKeyBytes(key);
    if (mode === "pq-only") {
        const alg = px === "mldsa87" ? PQ_ALG.mldsa87 : PQ_ALG.mldsa65;
        const signature = pqSign(px, msg, pq.secretKey);
        return {
            caller_pubkey: toHex(pq.publicKey),
            caller_signature: toHex(signature),
            caller_ts_ms: ts,
            caller_nonce: nonce,
            caller_alg: alg,
            caller_sig_version: SIG_VERSION_V4,
        };
    }
    const alg = px === "mldsa87" ? PQ_ALG.hybridEd25519Mldsa87 : PQ_ALG.hybridEd25519Mldsa65;
    const edSig = sign(key, msg);
    const pqSig = pqSign(px, msg, pq.secretKey);
    return {
        caller_pubkey: toHex(concat([edPk, pq.publicKey])),
        caller_signature: toHex(concat([edSig, pqSig])),
        caller_ts_ms: ts,
        caller_nonce: nonce,
        caller_alg: alg,
        caller_sig_version: SIG_VERSION_V3,
    };
}
/**
 * Sign a native transfer with a post-quantum envelope and return it in the
 * shape `sendTransaction` expects (fields are hex-encoded strings).
 */
export function signTransferPq(key, from, to, amount, nonce, opts = {}) {
    const chainId = opts.chainId ?? 0n;
    const mode = opts.mode ?? "hybrid";
    const px = opts.alg ?? "mldsa65";
    const pq = derivePqKey(key, px);
    if (mode === "pq-only") {
        const alg = px === "mldsa65" ? PQ_ALG.mldsa65 : PQ_ALG.mldsa87;
        const msg = transferPreimageV3(chainId, from, to, amount, nonce, alg);
        const signature = pqSign(px, msg, pq.secretKey);
        return {
            from, to, amount, nonce,
            signature: toHex(signature),
            pubkey: toHex(pq.publicKey),
            sig_version: SIG_VERSION_V4,
            alg,
        };
    }
    const alg = px === "mldsa65" ? PQ_ALG.hybridEd25519Mldsa65 : PQ_ALG.hybridEd25519Mldsa87;
    const msg = transferPreimageV3(chainId, from, to, amount, nonce, alg);
    const edSig = sign(key, msg);
    const pqSig = pqSign(px, msg, pq.secretKey);
    const edPk = toPublicKeyBytes(key);
    return {
        from, to, amount, nonce,
        signature: toHex(concat([edSig, pqSig])),
        pubkey: toHex(concat([edPk, pq.publicKey])),
        sig_version: SIG_VERSION_V3,
        alg,
    };
}
/**
 * Verify a v3/v4 transfer envelope exactly as a node does. Useful for wallet
 * self-checks and for tests.
 */
export function verifyTransferPq(tx, chainId = 0n) {
    const pk = fromHex(tx.pubkey);
    const sig = fromHex(tx.signature);
    const msg = transferPreimageV3(chainId, tx.from, tx.to, tx.amount, tx.nonce, tx.alg);
    if (tx.sig_version === SIG_VERSION_V4) {
        const px = tx.alg === PQ_ALG.mldsa87 ? "mldsa87" : "mldsa65";
        return pqVerify(px, sig, msg, pk);
    }
    if (tx.sig_version !== SIG_VERSION_V3)
        return false;
    // Hybrid: verify the Ed25519 half, then the ML-DSA half.
    const px = tx.alg === PQ_ALG.hybridEd25519Mldsa87 ? "mldsa87" : "mldsa65";
    const edPk = pk.subarray(0, 32);
    const pqPk = pk.subarray(32);
    const edSig = sig.subarray(0, 64);
    const pqSig = sig.subarray(64);
    let edOk = false;
    try {
        edOk = ed25519VerifyImpl(edSig, msg, edPk);
    }
    catch {
        return false;
    }
    if (!edOk)
        return false;
    return pqVerify(px, pqSig, msg, pqPk);
}
function fromHex(hex) {
    if (hex.length % 2 !== 0)
        throw new Error("odd hex length");
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
}
//# sourceMappingURL=wallet-pq.js.map