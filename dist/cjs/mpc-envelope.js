"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.envelopePreimage = envelopePreimage;
exports.computeBindingHash = computeBindingHash;
exports.withBinding = withBinding;
exports.assertClientBinding = assertClientBinding;
exports.transferEnvelope = transferEnvelope;
exports.tokenTransferEnvelope = tokenTransferEnvelope;
exports.contractCallEnvelope = contractCallEnvelope;
exports.treasuryExecEnvelope = treasuryExecEnvelope;
exports.randomRequestId = randomRequestId;
/**
 * MPC request envelopes and binding — mirrors `services/mpc/proto/envelope.ts`.
 *
 * The client builds the envelope locally and computes `binding.tx_hash` from
 * the unsigned transaction fields. The coordinator and every signer recompute
 * the same hash and reject a mismatch, so a tampered or mismatched payload can
 * never be signed. This module must stay byte-for-byte compatible with the
 * service; the KATs in `mpc.test.ts` pin the transfer and treasury preimages.
 */
const blake3_1 = require("@noble/hashes/blake3");
const domain_js_1 = require("./domain.js");
const mpc_types_js_1 = require("./mpc-types.js");
const wallet_transaction_js_1 = require("./wallet-transaction.js");
const UTF8 = new TextEncoder();
/** The exact bytes an MPC signature covers for this envelope. */
function envelopePreimage(envelope) {
    const p = envelope.payload;
    switch (envelope.kind) {
        case "transfer": {
            const t = p;
            return (0, domain_js_1.transferPreimage)(big(t.chain_id), t.from, t.to, big(t.amount), big(t.nonce));
        }
        case "token_transfer": {
            const t = p;
            return (0, domain_js_1.tokenTransferPreimage)(big(t.chain_id), t.from, t.token_symbol, t.to, big(t.amount), big(t.nonce));
        }
        case "contract_call": {
            const c = p;
            // `callContract` on the node verifies a raw Ed25519 signature over this
            // UTF-8 string (rpc_server.zig `verifyContractCallerAuth`). The aggregate
            // must match those bytes, not a v2 caller-auth frame.
            return UTF8.encode(`${c.contract_sp}|${c.method}|${c.args}|${c.timestamp_ms}|${c.nonce}`);
        }
        case "treasury_exec": {
            const t = p;
            const data = t.data ? (0, wallet_transaction_js_1.fromHex)(t.data) : new Uint8Array(0);
            return (0, domain_js_1.mpcThresholdPreimage)(big(t.chain_id), big(t.account_id), big(t.tx_id), t.proposal_type, data);
        }
    }
}
/** Expected `binding.tx_hash` (lowercase hex). */
function computeBindingHash(envelope) {
    return (0, wallet_transaction_js_1.toHex)((0, blake3_1.blake3)(envelopePreimage(envelope)));
}
/** Fill `binding.tx_hash` in place and return the envelope. */
function withBinding(envelope) {
    envelope.binding.tx_hash = computeBindingHash(envelope);
    return envelope;
}
/** Client-side guard: refuse to send an envelope whose declared hash is wrong. */
function assertClientBinding(envelope) {
    const expected = computeBindingHash(envelope);
    if (expected !== envelope.binding.tx_hash.toLowerCase()) {
        (0, mpc_types_js_1.mpcFail)("BINDING_MISMATCH", "envelope binding does not commit to the payload");
    }
}
// ── Builders ─────────────────────────────────────────────────────────────────
function transferEnvelope(from, to, amount, nonce, defaults = {}) {
    return finish("transfer", from, { chain_id: chainId(defaults), from, to, amount: amount.toString(), nonce: nonce.toString() }, nonce, defaults);
}
function tokenTransferEnvelope(from, tokenSymbol, to, amount, nonce, defaults = {}) {
    return finish("token_transfer", from, {
        chain_id: chainId(defaults),
        from,
        token_symbol: tokenSymbol,
        to,
        amount: amount.toString(),
        nonce: nonce.toString(),
    }, nonce, defaults);
}
function contractCallEnvelope(from, contractSp, method, args, principal, timestampMs, nonce, defaults = {}) {
    return finish("contract_call", from, {
        chain_id: chainId(defaults),
        contract_sp: contractSp,
        method,
        args,
        principal: principal.toString(),
        timestamp_ms: BigInt(timestampMs).toString(),
        nonce: nonce.toString(),
    }, nonce, defaults);
}
function treasuryExecEnvelope(account, accountId, txId, proposalType, dataHex, defaults = {}) {
    const payload = {
        chain_id: chainId(defaults),
        account_id: accountId.toString(),
        tx_id: txId.toString(),
        proposal_type: proposalType,
    };
    if (dataHex)
        payload.data = dataHex.toLowerCase();
    return finish("treasury_exec", account, payload, txId, defaults);
}
// ── Helpers ──────────────────────────────────────────────────────────────────
function finish(kind, account, payload, nonce, defaults) {
    const envelope = {
        request_id: defaults.requestId ?? randomRequestId(),
        account,
        kind,
        binding: {
            tx_hash: "",
            nonce: nonce.toString(),
            expires_at_ms: defaults.expiresAtMs ?? Date.now() + 5 * 60_000,
        },
        purpose: defaults.purpose ?? "mpc_request",
        dapp_origin: defaults.dappOrigin ?? "unspecified",
        policy_id: defaults.policyId ?? "",
        payload,
    };
    if (defaults.threshold)
        envelope.threshold = defaults.threshold;
    if (defaults.rounds)
        envelope.rounds = defaults.rounds;
    return withBinding(envelope);
}
function chainId(defaults) {
    return (defaults.chainId ?? 1n).toString();
}
function big(value) {
    return BigInt(value);
}
/** `request_id` must match `[A-Za-z0-9._:-]+` (see the service parser). */
function randomRequestId() {
    const cryptoObj = globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
        return `mpc-${cryptoObj.randomUUID()}`;
    }
    // Fallback for environments without WebCrypto UUIDs; still unique enough for
    // idempotency within a request window, and matches the allowed charset.
    let out = "mpc-";
    const bytes = cryptoObj ? cryptoObj.getRandomValues(new Uint8Array(16)) : null;
    if (bytes) {
        for (const b of bytes)
            out += b.toString(16).padStart(2, "0");
    }
    else {
        out += `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }
    return out;
}
//# sourceMappingURL=mpc-envelope.js.map