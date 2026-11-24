/**
 * MPC signer — a drop-in `Signer` backed by a FROST threshold account
 * (MPC.md §7.3).
 *
 * The client device holds share `D1`, but **FROST mathematics is not
 * implemented here**. `FrostDeviceBackend` is the seam for an audited
 * implementation (the same policy as the server side: no hand-rolled threshold
 * crypto on the Mainnet path). Without a backend, round participation and raw
 * message signing fail closed with `BACKEND_UNAVAILABLE`; ordinary
 * transaction signing still works because the coordinator drives the rounds
 * with the server-side signers.
 *
 * The share itself is sealed with a WebCrypto key (PRF or passcode) — see
 * `mpc-webauthn.ts` — and the sealed form is what a device stores.
 */
import { blake3 } from "@noble/hashes/blake3";
import { base58Encode } from "./base58.js";
import { issuerIdFromPublicKey } from "./domain.js";
import { sealBytes, shareAad } from "./mpc-backup.js";
import { base64ToBytes, bytesToBase64, own } from "./mpc-bytes.js";
import { contractCallEnvelope, transferEnvelope } from "./mpc-envelope.js";
import { mpcFail, } from "./mpc-types.js";
import { isValidAddress, pubkeyToAddressV2 } from "./wallet-slip0010.js";
import { toHex } from "./wallet-transaction.js";
/** Fail-closed backend used when no audited FROST implementation is present. */
export class UnavailableDeviceBackend {
    kind = "unavailable";
    async commit(_sessionId, _preimage) {
        mpcFail("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
    }
    async sign(_sessionId, _preimage, _commitments) {
        mpcFail("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
    }
}
const DEFAULT_REQUEST_TTL_MS = 5 * 60_000;
const SIGNATURE_BYTES = 64;
export class MpcSigner {
    accountKind = "threshold_key";
    #cfg;
    #now;
    constructor(cfg) {
        if (!isValidAddress(cfg.account))
            mpcFail("INVALID_ENVELOPE", "account must be a .sp address");
        if (!/^[0-9a-fA-F]{64}$/.test(cfg.groupPubkeyHex)) {
            mpcFail("INVALID_ENVELOPE", "groupPubkeyHex must be 32 bytes of hex");
        }
        if (!addressMatchesGroupKey(cfg.account, cfg.groupPubkeyHex)) {
            mpcFail("BINDING_MISMATCH", "account is not the address of the group public key");
        }
        this.#cfg = cfg;
        this.#now = cfg.now ?? (() => Date.now());
    }
    get pubkeyHex() {
        return this.#cfg.groupPubkeyHex.toLowerCase();
    }
    get address() {
        return this.#cfg.account;
    }
    /** Round 1 participation for a client-held share. */
    async signRound1(preimage, sessionId = "local") {
        return this.#device().commit(sessionId, preimage);
    }
    /** Round 2 participation for a client-held share. */
    async signRound2(preimage, commitments, sessionId = "local") {
        return this.#device().sign(sessionId, preimage, commitments);
    }
    async signTransaction(from, to, amount, nonce) {
        this.#assertFrom(from);
        const envelope = transferEnvelope(from, to, amount, nonce, this.#defaults());
        const result = await this.#run(envelope);
        return {
            from,
            to,
            amount,
            nonce,
            signature: toHex(base64ToBytes(result.signature)),
            pubkey: this.pubkeyHex,
            sig_version: 2,
        };
    }
    async signContractCall(contractSp, method, args, nonce) {
        const timestampMs = this.#now();
        const principal = issuerIdFromPublicKey(hexToBytes(this.pubkeyHex));
        const envelope = contractCallEnvelope(this.address, contractSp, method, args, principal, timestampMs, BigInt(nonce), this.#defaults());
        const result = await this.#run(envelope);
        return {
            caller_pubkey: this.pubkeyHex,
            caller_signature: toHex(base64ToBytes(result.signature)),
            caller_ts_ms: timestampMs,
            caller_nonce: nonce,
        };
    }
    async signMessage(message) {
        const device = this.#cfg.device;
        const signMessage = device?.signMessage;
        if (!device || !signMessage) {
            mpcFail("BACKEND_UNAVAILABLE", "MPC message signing requires a device FROST backend (raw messages are not an envelope kind)");
        }
        const sig = await signMessage.call(device, own(message));
        if (sig.length !== SIGNATURE_BYTES) {
            mpcFail("SIGNATURE_INVALID", `signature is ${sig.length} bytes, expected 64`);
        }
        return sig;
    }
    /** Sign a fully-built envelope (advanced; most callers use the methods above). */
    async signEnvelope(request) {
        if (request.account !== this.address) {
            mpcFail("BINDING_MISMATCH", "envelope account is not this signer's account");
        }
        return this.#run(request);
    }
    async #run(envelope) {
        const result = await this.#cfg.client.sign(envelope, this.#auth());
        if (result.account !== this.address) {
            mpcFail("BINDING_MISMATCH", "coordinator signed a different account");
        }
        return result;
    }
    #defaults() {
        return {
            ...(this.#cfg.chainId !== undefined ? { chainId: this.#cfg.chainId } : {}),
            dappOrigin: this.#cfg.dappOrigin ?? "unspecified",
            policyId: this.#cfg.policyId,
            purpose: this.#cfg.purpose ?? "mpc_request",
            expiresAtMs: this.#now() + (this.#cfg.requestTtlMs ?? DEFAULT_REQUEST_TTL_MS),
        };
    }
    #auth() {
        return {
            role: this.#cfg.role ?? 0,
            dappOrigin: this.#cfg.dappOrigin ?? "unspecified",
        };
    }
    #assertFrom(from) {
        if (from !== this.address) {
            mpcFail("BINDING_MISMATCH", "transfer `from` must be the MPC account address");
        }
    }
    #device() {
        const device = this.#cfg.device;
        if (!device) {
            mpcFail("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
        }
        return device;
    }
}
/** Build an MPC signer. The client owns the session/token lifecycle. */
export function createMpcSigner(cfg) {
    return new MpcSigner(cfg);
}
/**
 * Seal the client share for storage. The wrapping key comes from
 * `derivePrfWrapKey` / `derivePasscodeKey`; the PRF salt and credential id are
 * public and stored alongside.
 */
export async function sealClientShare(share, key, meta, prfSalt, credentialId) {
    const blob = await sealBytes(share, key, shareAad(meta));
    return {
        blob,
        account: meta.account,
        groupPubkeyHex: meta.groupPubkeyHex.toLowerCase(),
        policyId: meta.policyId,
        prfSalt: bytesToBase64(prfSalt),
        credentialId: bytesToBase64(credentialId),
    };
}
// ── Address derivation (mirror `services/mpc/proto/address.ts`) ──────────────
function addressMatchesGroupKey(account, groupPubkeyHex) {
    const pubkey = hexToBytes(groupPubkeyHex);
    const body = account.endsWith(".sp") ? account.slice(0, -3) : account;
    // v1 (12 chars): Base58(Blake3(pubkey)[0..10])[0..12]
    if (body.length === 12) {
        return base58Encode(blake3(pubkey).slice(0, 10)).slice(0, 12) === body;
    }
    // v2 (22 chars): derived domain-separated Blake3, 16 bytes, padded.
    if (body.length === 22) {
        return pubkeyToAddressV2(pubkey).slice(0, -3) === body;
    }
    return false;
}
function hexToBytes(hex) {
    const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}
//# sourceMappingURL=wallet-frost.js.map