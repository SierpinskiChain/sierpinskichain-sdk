/**
 * TriWallet connector — dApp wallet integration.
 *
 * Two transports are supported:
 *   1. Popup — opens TriWallet as a popup and communicates via postMessage.
 *   2. Redirect — navigates to TriWallet and back via URL (for PWAs and
 *      docked apps where `window.opener` is unavailable, e.g. Safari).
 *
 * Framework-agnostic. For React bindings, see ./triwallet-react.tsx.
 */
import type { AccountKind } from "./mpc-types.js";
export type DappMethod = "spc_requestAccounts" | "spc_sendTransaction" | "spc_signMessage" | "spc_signTypedData" | "spc_hasSbt" | "spc_getBalance" | "spc_resolveName" | "spc_createDid" | "spc_getAccountKind" | "spc_openMpcSession";
export interface DappRequest {
    id: string;
    method: DappMethod;
    params: unknown[];
    origin: string;
}
export interface DappResponse {
    id: string;
    result?: unknown;
    error?: {
        code: number;
        message: string;
    };
}
export interface TxParams {
    from: string;
    to: string;
    amount: string;
    token?: string;
    memo?: string;
    finalityLevel?: number;
}
export interface ProviderConfig {
    walletUrl?: string;
}
export declare const TRIWALLET_URL = "https://triwallet.org";
export declare function listenForWalletResponses(): void;
export declare function connectToTriWallet(triWalletUrl: string, method: DappMethod, params?: unknown[], origin?: string): Promise<unknown>;
export interface TriWalletConnectResult {
    accounts: string[];
    /** Per-account detail: current address, its legacy v1 twin and the pubkey. */
    accountsDetailed?: TriWalletAccount[];
    /** v1 twins of the connected accounts (same key, older width). */
    legacyAccounts?: string[];
    /** v1 → v2 mapping for accounts the user already upgraded in TriWallet. */
    migratedFrom?: Record<string, string>;
    /** Present when the connect request included a challenge. */
    signature?: string;
    pubkey?: string;
}
export interface TriWalletAccount {
    /** Current address (v2 after an upgrade). */
    address: string;
    /** The legacy v1 address for the same key, when known. */
    legacyAddress?: string;
    /** Hex public key, when the wallet shared it. */
    pubkey?: string;
    /** Optional human name (never substitute this for `address`). */
    spName?: string;
}
export declare function connectTriWallet(walletUrl?: string, challenge?: string): Promise<TriWalletConnectResult>;
/**
 * Normalize every shape `spc_requestAccounts` has returned over time:
 * a bare string array, `{ accounts }`, or the current object with aliases.
 * Older wallets may answer with an spName instead of an address; it is kept in
 * `accountsDetailed[].spName` and never trusted as an address.
 */
export declare function normalizeConnectResult(raw: unknown): TriWalletConnectResult;
/**
 * v1 → v2 map extracted from a connect result. Use it to keep an existing
 * dApp session valid after the user upgrades in TriWallet.
 */
export declare function addressAliasMap(result: TriWalletConnectResult): Record<string, string>;
/**
 * Resolve an address stored by the dApp to the wallet's current address.
 * Returns `null` when the account is not part of this connection.
 * A bare legacy address is matched through the alias map; a v2 address matches
 * directly. Never compare addresses by length truncation.
 */
export declare function resolveConnectedAddress(result: TriWalletConnectResult, storedAddress: string): string | null;
/**
 * TriWallet's post-quantum binding for a v3 account. The wallet returns this
 * alongside the Ed25519 half of `spc_signMessage`; both halves sign the same
 * text, and the v3 address commits to the concatenated hybrid key.
 */
export interface TriWalletPqBinding {
    /** The v3 address the PQ half binds to (when the wallet reports it). */
    address?: string;
    /** Algorithm id: 4 = hybrid Ed25519 ‖ ML-DSA-65. */
    alg?: number;
    /** ML-DSA public key, hex. */
    pqPubkey?: string;
    /** ML-DSA signature over the same text, hex. */
    pqSignature?: string;
}
export interface TriWalletSignResult {
    signature: string;
    pubkey: string;
    /**
     * Present for a v3 account: the ML-DSA half of the same signature.
     *
     * A v3 address commits to the full hybrid key, so a bare Ed25519 envelope
     * cannot bind it. Concatenate `pubkey ‖ pq.pqPubkey` and
     * `signature ‖ pq.pqSignature` to build the hybrid envelope the node expects
     * (`caller_alg: 4`, `caller_sig_version: 3`). Absent for v1/v2 accounts and
     * older wallets.
     */
    pq?: TriWalletPqBinding;
}
/**
 * Normalize a TriWallet sign response. TriWallet returns `spc_signMessage` as
 * a JSON-encoded string `{"signature":"0x…","pubkey":"0x…"}` (and older
 * versions returned the signature string directly), while `spc_requestAccounts`
 * can return an object. This handles every shape.
 */
export declare function parseSignResult(raw: unknown): TriWalletSignResult;
export declare function signMessageWithTriWallet(message: string, walletUrl?: string): Promise<TriWalletSignResult>;
export interface TriWalletSendResult {
    hash: string;
    /** Address the wallet actually signed from (v2 after an upgrade). */
    from?: string;
}
/**
 * Normalize an `spc_sendTransaction` result. The wallet returns `{ hash, from }`;
 * older versions returned the hash directly.
 */
export declare function parseSendResult(raw: unknown): TriWalletSendResult;
/** Submit a transfer; returns the transaction hash (older signature). */
export declare function sendTransactionViaTriWallet(params: TxParams, walletUrl?: string): Promise<string>;
/** Submit a transfer and also learn which address the wallet signed from. */
export declare function sendTransactionViaTriWalletDetailed(params: TxParams, walletUrl?: string): Promise<TriWalletSendResult>;
/** True when running as an installed PWA (display-mode standalone). */
export declare function isStandalonePwa(): boolean;
/**
 * True when the popup flow should be avoided: a standalone PWA on Safari
 * (which drops `window.opener`). Chrome PWAs keep `window.opener`, so they can
 * keep using the popup flow.
 */
export declare function shouldUseRedirectFlow(): boolean;
/**
 * Low-level redirect request. Navigates the current page to TriWallet; it will
 * return to `returnUri` (defaults to the current URL, minus any stale
 * `spc_response`) with the result in the `spc_response` query param.
 */
export declare function redirectRequest(method: DappMethod, params?: unknown[], walletUrl?: string, returnUri?: string, message?: string): void;
/** Navigate to TriWallet to request accounts, returning via redirect. */
export declare function redirectConnect(walletUrl?: string): void;
/** Navigate to TriWallet to sign `message`, returning via redirect. */
export declare function redirectSignMessage(message: string, walletUrl?: string): void;
/** Navigate to TriWallet to send a transaction, returning via redirect. */
export declare function redirectSendTransaction(params: TxParams, walletUrl?: string): void;
export interface WalletRedirectResult {
    method: DappMethod;
    /** Raw result from TriWallet (see `parseSignResult` for sign messages). */
    result?: unknown;
    /** The message passed to `redirectSignMessage` (spc_signMessage only). */
    message?: string;
    error?: string;
}
/**
 * Read a `spc_response` from the URL after returning from TriWallet, then clear
 * it from the URL and sessionStorage. Returns null when there is nothing to do.
 */
export declare function consumeWalletRedirect(): WalletRedirectResult | null;
export declare class TriWalletProvider {
    private walletUrl;
    private connectedAccounts;
    private started;
    constructor(config?: ProviderConfig);
    init(): void;
    requestAccounts(): Promise<string[]>;
    signMessage(message: string): Promise<string>;
    sendTransaction(params: TxParams): Promise<string>;
    signTypedData(data: unknown): Promise<string>;
    hasSbt(address: string, tokenType: string): Promise<boolean>;
    resolveSpName(name: string): Promise<string>;
    createDid(address: string): Promise<string>;
    /** How the wallet controls `address`: single key or a threshold group. */
    getAccountKind(address: string): Promise<AccountKind>;
    /**
     * Ask the wallet to open an MPC session (biometric/step-up handled inside
     * the wallet). Returns the non-secret session summary — never the token.
     */
    openMpcSession(params?: {
        account?: string;
        autoApprove?: boolean;
        stepUp?: string;
    }): Promise<{
        expiresAtMs: number;
        stepUp: string;
    }>;
    get accounts(): string[];
}
//# sourceMappingURL=triwallet.d.ts.map