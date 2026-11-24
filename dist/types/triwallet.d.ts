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
    signature?: string;
    pubkey?: string;
}
export declare function connectTriWallet(walletUrl?: string, challenge?: string): Promise<TriWalletConnectResult>;
export interface TriWalletSignResult {
    signature: string;
    pubkey: string;
}
/**
 * Normalize a TriWallet sign response. TriWallet returns `spc_signMessage` as
 * a JSON-encoded string `{"signature":"0x…","pubkey":"0x…"}` (and older
 * versions returned the signature string directly), while `spc_requestAccounts`
 * can return an object. This handles every shape.
 */
export declare function parseSignResult(raw: unknown): TriWalletSignResult;
export declare function signMessageWithTriWallet(message: string, walletUrl?: string): Promise<TriWalletSignResult>;
export declare function sendTransactionViaTriWallet(params: TxParams, walletUrl?: string): Promise<string>;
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