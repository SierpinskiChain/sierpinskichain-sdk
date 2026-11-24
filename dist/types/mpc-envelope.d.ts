import type { SignRequestEnvelope } from "./mpc-types.js";
export interface EnvelopeDefaults {
    requestId?: string;
    chainId?: bigint;
    purpose?: string;
    dappOrigin?: string;
    policyId?: string;
    expiresAtMs?: number;
    threshold?: {
        t: number;
        n: number;
    };
    rounds?: {
        signers: string[];
    };
}
/** The exact bytes an MPC signature covers for this envelope. */
export declare function envelopePreimage(envelope: SignRequestEnvelope): Uint8Array;
/** Expected `binding.tx_hash` (lowercase hex). */
export declare function computeBindingHash(envelope: SignRequestEnvelope): string;
/** Fill `binding.tx_hash` in place and return the envelope. */
export declare function withBinding(envelope: SignRequestEnvelope): SignRequestEnvelope;
/** Client-side guard: refuse to send an envelope whose declared hash is wrong. */
export declare function assertClientBinding(envelope: SignRequestEnvelope): void;
export declare function transferEnvelope(from: string, to: string, amount: bigint, nonce: bigint, defaults?: EnvelopeDefaults): SignRequestEnvelope;
export declare function tokenTransferEnvelope(from: string, tokenSymbol: string, to: string, amount: bigint, nonce: bigint, defaults?: EnvelopeDefaults): SignRequestEnvelope;
export declare function contractCallEnvelope(from: string, contractSp: string, method: string, args: string, principal: bigint, timestampMs: number | bigint, nonce: bigint, defaults?: EnvelopeDefaults): SignRequestEnvelope;
export declare function treasuryExecEnvelope(account: string, accountId: bigint, txId: bigint, proposalType: number, dataHex: string | undefined, defaults?: EnvelopeDefaults): SignRequestEnvelope;
/** `request_id` must match `[A-Za-z0-9._:-]+` (see the service parser). */
export declare function randomRequestId(): string;
//# sourceMappingURL=mpc-envelope.d.ts.map