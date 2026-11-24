"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MpcSigner = exports.UnavailableDeviceBackend = void 0;
exports.createMpcSigner = createMpcSigner;
exports.sealClientShare = sealClientShare;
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
const blake3_1 = require("@noble/hashes/blake3");
const base58_js_1 = require("./base58.js");
const domain_js_1 = require("./domain.js");
const mpc_backup_js_1 = require("./mpc-backup.js");
const mpc_bytes_js_1 = require("./mpc-bytes.js");
const mpc_envelope_js_1 = require("./mpc-envelope.js");
const mpc_types_js_1 = require("./mpc-types.js");
const wallet_slip0010_js_1 = require("./wallet-slip0010.js");
const wallet_transaction_js_1 = require("./wallet-transaction.js");
/** Fail-closed backend used when no audited FROST implementation is present. */
class UnavailableDeviceBackend {
    kind = "unavailable";
    async commit(_sessionId, _preimage) {
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
    }
    async sign(_sessionId, _preimage, _commitments) {
        (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
    }
}
exports.UnavailableDeviceBackend = UnavailableDeviceBackend;
const DEFAULT_REQUEST_TTL_MS = 5 * 60_000;
const SIGNATURE_BYTES = 64;
class MpcSigner {
    accountKind = "threshold_key";
    #cfg;
    #now;
    constructor(cfg) {
        if (!(0, wallet_slip0010_js_1.isValidAddress)(cfg.account))
            (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "account must be a .sp address");
        if (!/^[0-9a-fA-F]{64}$/.test(cfg.groupPubkeyHex)) {
            (0, mpc_types_js_1.mpcFail)("INVALID_ENVELOPE", "groupPubkeyHex must be 32 bytes of hex");
        }
        if (!addressMatchesGroupKey(cfg.account, cfg.groupPubkeyHex)) {
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "account is not the address of the group public key");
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
        const envelope = (0, mpc_envelope_js_1.transferEnvelope)(from, to, amount, nonce, this.#defaults());
        const result = await this.#run(envelope);
        return {
            from,
            to,
            amount,
            nonce,
            signature: (0, wallet_transaction_js_1.toHex)((0, mpc_bytes_js_1.base64ToBytes)(result.signature)),
            pubkey: this.pubkeyHex,
            sig_version: 2,
        };
    }
    async signContractCall(contractSp, method, args, nonce) {
        const timestampMs = this.#now();
        const principal = (0, domain_js_1.issuerIdFromPublicKey)(hexToBytes(this.pubkeyHex));
        const envelope = (0, mpc_envelope_js_1.contractCallEnvelope)(this.address, contractSp, method, args, principal, timestampMs, BigInt(nonce), this.#defaults());
        const result = await this.#run(envelope);
        return {
            caller_pubkey: this.pubkeyHex,
            caller_signature: (0, wallet_transaction_js_1.toHex)((0, mpc_bytes_js_1.base64ToBytes)(result.signature)),
            caller_ts_ms: timestampMs,
            caller_nonce: nonce,
        };
    }
    async signMessage(message) {
        const device = this.#cfg.device;
        const signMessage = device?.signMessage;
        if (!device || !signMessage) {
            (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "MPC message signing requires a device FROST backend (raw messages are not an envelope kind)");
        }
        const sig = await signMessage.call(device, (0, mpc_bytes_js_1.own)(message));
        if (sig.length !== SIGNATURE_BYTES) {
            (0, mpc_types_js_1.mpcFail)("SIGNATURE_INVALID", `signature is ${sig.length} bytes, expected 64`);
        }
        return sig;
    }
    /** Sign a fully-built envelope (advanced; most callers use the methods above). */
    async signEnvelope(request) {
        if (request.account !== this.address) {
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "envelope account is not this signer's account");
        }
        return this.#run(request);
    }
    async #run(envelope) {
        const result = await this.#cfg.client.sign(envelope, this.#auth());
        if (result.account !== this.address) {
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "coordinator signed a different account");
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
            (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "transfer `from` must be the MPC account address");
        }
    }
    #device() {
        const device = this.#cfg.device;
        if (!device) {
            (0, mpc_types_js_1.mpcFail)("BACKEND_UNAVAILABLE", "no audited device FROST backend is configured");
        }
        return device;
    }
}
exports.MpcSigner = MpcSigner;
/** Build an MPC signer. The client owns the session/token lifecycle. */
function createMpcSigner(cfg) {
    return new MpcSigner(cfg);
}
/**
 * Seal the client share for storage. The wrapping key comes from
 * `derivePrfWrapKey` / `derivePasscodeKey`; the PRF salt and credential id are
 * public and stored alongside.
 */
async function sealClientShare(share, key, meta, prfSalt, credentialId) {
    const blob = await (0, mpc_backup_js_1.sealBytes)(share, key, (0, mpc_backup_js_1.shareAad)(meta));
    return {
        blob,
        account: meta.account,
        groupPubkeyHex: meta.groupPubkeyHex.toLowerCase(),
        policyId: meta.policyId,
        prfSalt: (0, mpc_bytes_js_1.bytesToBase64)(prfSalt),
        credentialId: (0, mpc_bytes_js_1.bytesToBase64)(credentialId),
    };
}
// ── Address derivation (mirror `services/mpc/proto/address.ts`) ──────────────
function addressMatchesGroupKey(account, groupPubkeyHex) {
    const pubkey = hexToBytes(groupPubkeyHex);
    const body = account.endsWith(".sp") ? account.slice(0, -3) : account;
    // v1 (12 chars): Base58(Blake3(pubkey)[0..10])[0..12]
    if (body.length === 12) {
        return (0, base58_js_1.base58Encode)((0, blake3_1.blake3)(pubkey).slice(0, 10)).slice(0, 12) === body;
    }
    // v2 (22 chars): derived domain-separated Blake3, 16 bytes, padded.
    if (body.length === 22) {
        return (0, wallet_slip0010_js_1.pubkeyToAddressV2)(pubkey).slice(0, -3) === body;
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