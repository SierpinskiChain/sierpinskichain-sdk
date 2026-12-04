"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TriWalletProvider = exports.TRIWALLET_URL = void 0;
exports.listenForWalletResponses = listenForWalletResponses;
exports.connectToTriWallet = connectToTriWallet;
exports.connectTriWallet = connectTriWallet;
exports.normalizeConnectResult = normalizeConnectResult;
exports.addressAliasMap = addressAliasMap;
exports.resolveConnectedAddress = resolveConnectedAddress;
exports.parseSignResult = parseSignResult;
exports.signMessageWithTriWallet = signMessageWithTriWallet;
exports.parseSendResult = parseSendResult;
exports.sendTransactionViaTriWallet = sendTransactionViaTriWallet;
exports.sendTransactionViaTriWalletDetailed = sendTransactionViaTriWalletDetailed;
exports.isStandalonePwa = isStandalonePwa;
exports.shouldUseRedirectFlow = shouldUseRedirectFlow;
exports.redirectRequest = redirectRequest;
exports.redirectConnect = redirectConnect;
exports.redirectSignMessage = redirectSignMessage;
exports.redirectSendTransaction = redirectSendTransaction;
exports.consumeWalletRedirect = consumeWalletRedirect;
// ── Constants ───────────────────────────────────────────────────────────────
exports.TRIWALLET_URL = "https://triwallet.org";
const POPUP_WIDTH = 420;
const POPUP_HEIGHT = 680;
const REQUEST_TIMEOUT_MS = 300_000;
const RESPONSE_TYPE = "SPC_RESPONSE";
// sessionStorage keys used by the redirect flow. Namespaced to avoid clashes
// with the host dApp.
const REDIRECT_METHOD_KEY = "spc_wallet_method";
const REDIRECT_MESSAGE_KEY = "spc_wallet_message";
// ── Pending request registry ────────────────────────────────────────────────
let requestCounter = 0;
const pendingRequests = new Map();
// ── Message listener ────────────────────────────────────────────────────────
function drainSessionStorage() {
    if (typeof window === "undefined")
        return;
    for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key?.startsWith("spc_response_"))
            continue;
        try {
            const raw = sessionStorage.getItem(key);
            if (!raw)
                continue;
            const response = JSON.parse(raw);
            const pending = pendingRequests.get(response.id);
            if (pending) {
                pendingRequests.delete(response.id);
                sessionStorage.removeItem(key);
                if (response.error) {
                    pending.reject(new Error(response.error.message ?? "Request rejected"));
                }
                else {
                    pending.resolve(response.result);
                }
            }
        }
        catch { /* skip */ }
    }
}
function listenForWalletResponses() {
    if (typeof window === "undefined")
        return;
    const handler = (event) => {
        if (event.data?.type === RESPONSE_TYPE) {
            const { id, result, error } = event.data;
            const pending = pendingRequests.get(id);
            if (pending) {
                pendingRequests.delete(id);
                if (error) {
                    pending.reject(new Error(error.message ?? "Request rejected"));
                }
                else {
                    pending.resolve(result);
                }
            }
        }
    };
    window.addEventListener("message", handler);
    drainSessionStorage();
}
// ── Core connection ─────────────────────────────────────────────────────────
function connectToTriWallet(triWalletUrl, method, params = [], origin) {
    const dappOrigin = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
    return new Promise((resolve, reject) => {
        const id = `spc_${++requestCounter}_${Date.now()}`;
        const request = { id, method, params, origin: dappOrigin };
        pendingRequests.set(id, { resolve, reject });
        const timer = setTimeout(() => {
            if (pendingRequests.has(id)) {
                pendingRequests.delete(id);
                reject(new Error("TriWallet request timed out"));
            }
        }, REQUEST_TIMEOUT_MS);
        pendingRequests.set(id, {
            resolve: (value) => { clearTimeout(timer); resolve(value); },
            reject: (err) => { clearTimeout(timer); reject(err); },
        });
        const left = window.screenX + (window.outerWidth - POPUP_WIDTH) / 2;
        const top = window.screenY + (window.outerHeight - POPUP_HEIGHT) / 2;
        const payload = encodeURIComponent(JSON.stringify(request));
        const url = `${triWalletUrl}/dapp/connect?spc_request=${payload}`;
        const popup = window.open(url, "TriWallet", `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top},popup=1`);
        if (!popup) {
            pendingRequests.delete(id);
            clearTimeout(timer);
            reject(new Error("Popup blocked. Please allow popups to connect your wallet."));
        }
    });
}
function connectTriWallet(walletUrl = exports.TRIWALLET_URL, challenge) {
    return connectToTriWallet(walletUrl, "spc_requestAccounts", challenge ? ["", challenge] : [])
        .then(normalizeConnectResult);
}
function isString(v) {
    return typeof v === "string" && v.length > 0;
}
function asObject(v) {
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
}
/**
 * Normalize every shape `spc_requestAccounts` has returned over time:
 * a bare string array, `{ accounts }`, or the current object with aliases.
 * Older wallets may answer with an spName instead of an address; it is kept in
 * `accountsDetailed[].spName` and never trusted as an address.
 */
function normalizeConnectResult(raw) {
    if (Array.isArray(raw)) {
        return { accounts: raw.filter(isString) };
    }
    let parsed = raw;
    if (typeof raw === "string") {
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            return { accounts: [] };
        }
    }
    const obj = asObject(parsed);
    if (!obj)
        return { accounts: [] };
    const accounts = Array.isArray(obj.accounts) ? obj.accounts.filter(isString) : [];
    const legacyAccounts = Array.isArray(obj.legacyAccounts)
        ? obj.legacyAccounts.filter(isString)
        : undefined;
    const migratedFrom = asObject(obj.migratedFrom)
        ? Object.fromEntries(Object.entries(obj.migratedFrom).filter((entry) => isString(entry[1])))
        : undefined;
    let accountsDetailed;
    if (Array.isArray(obj.accountsDetailed)) {
        accountsDetailed = obj.accountsDetailed
            .map(asObject)
            .filter((a) => a !== null && isString(a.address))
            .map((a) => ({
            address: a.address,
            legacyAddress: isString(a.legacyAddress) ? a.legacyAddress : undefined,
            pubkey: isString(a.pubkey) ? a.pubkey : undefined,
            spName: isString(a.spName) ? a.spName : undefined,
        }));
    }
    return {
        accounts,
        accountsDetailed,
        legacyAccounts,
        migratedFrom,
        signature: isString(obj.signature) ? obj.signature : undefined,
        pubkey: isString(obj.pubkey) ? obj.pubkey : undefined,
    };
}
/**
 * v1 → v2 map extracted from a connect result. Use it to keep an existing
 * dApp session valid after the user upgrades in TriWallet.
 */
function addressAliasMap(result) {
    const map = { ...(result.migratedFrom ?? {}) };
    for (const account of result.accountsDetailed ?? []) {
        if (account.legacyAddress)
            map[account.legacyAddress] = account.address;
    }
    return map;
}
/**
 * Resolve an address stored by the dApp to the wallet's current address.
 * Returns `null` when the account is not part of this connection.
 * A bare legacy address is matched through the alias map; a v2 address matches
 * directly. Never compare addresses by length truncation.
 */
function resolveConnectedAddress(result, storedAddress) {
    if (!storedAddress)
        return null;
    const map = addressAliasMap(result);
    const candidates = [storedAddress, map[storedAddress]].filter(isString);
    const match = result.accounts.find((a) => candidates.includes(a));
    return match ?? null;
}
/** Keep only the recognized PQ fields, so a wallet extension cannot smuggle junk. */
function parsePqBinding(raw) {
    if (!raw || typeof raw !== "object")
        return undefined;
    const obj = raw;
    const out = {};
    if (typeof obj.address === "string")
        out.address = obj.address;
    if (typeof obj.alg === "number")
        out.alg = obj.alg;
    if (typeof obj.pqPubkey === "string")
        out.pqPubkey = obj.pqPubkey;
    if (typeof obj.pqSignature === "string")
        out.pqSignature = obj.pqSignature;
    return Object.keys(out).length > 0 ? out : undefined;
}
/**
 * Normalize a TriWallet sign response. TriWallet returns `spc_signMessage` as
 * a JSON-encoded string `{"signature":"0x…","pubkey":"0x…"}` (and older
 * versions returned the signature string directly), while `spc_requestAccounts`
 * can return an object. This handles every shape.
 */
function parseSignResult(raw) {
    if (typeof raw === "string") {
        try {
            const parsed = JSON.parse(raw);
            const pq = parsePqBinding(parsed.pq);
            return {
                signature: typeof parsed.signature === "string" ? parsed.signature : raw,
                pubkey: typeof parsed.pubkey === "string" ? parsed.pubkey : "",
                ...(pq ? { pq } : {}),
            };
        }
        catch {
            return { signature: raw, pubkey: "" };
        }
    }
    const obj = raw;
    const pq = parsePqBinding(obj?.pq);
    return {
        signature: typeof obj?.signature === "string" ? obj.signature : "",
        pubkey: typeof obj?.pubkey === "string" ? obj.pubkey : "",
        ...(pq ? { pq } : {}),
    };
}
function signMessageWithTriWallet(message, walletUrl = exports.TRIWALLET_URL) {
    return connectToTriWallet(walletUrl, "spc_signMessage", [message]).then(parseSignResult);
}
/**
 * Normalize an `spc_sendTransaction` result. The wallet returns `{ hash, from }`;
 * older versions returned the hash directly.
 */
function parseSendResult(raw) {
    if (typeof raw === "string")
        return { hash: raw };
    const obj = asObject(raw);
    return {
        hash: isString(obj?.hash) ? obj.hash : "",
        from: isString(obj?.from) ? obj.from : undefined,
    };
}
/** Submit a transfer; returns the transaction hash (older signature). */
function sendTransactionViaTriWallet(params, walletUrl = exports.TRIWALLET_URL) {
    return sendTransactionViaTriWalletDetailed(params, walletUrl).then((r) => r.hash);
}
/** Submit a transfer and also learn which address the wallet signed from. */
function sendTransactionViaTriWalletDetailed(params, walletUrl = exports.TRIWALLET_URL) {
    return connectToTriWallet(walletUrl, "spc_sendTransaction", [params]).then(parseSendResult);
}
// ── Redirect-based flow (for PWAs / docked apps) ────────────────────────────
//
// Safari "Add to Dock" PWAs drop `window.opener`, so the popup flow cannot
// receive TriWallet's response. The redirect flow avoids popups entirely: the
// dApp navigates to TriWallet, and TriWallet navigates back with the result in
// a `spc_response` query param.
//
// Typical usage:
//   if (shouldUseRedirectFlow()) {
//     redirectSignMessage(nonce);           // navigate away…
//   }
//   // …on the page that TriWallet returns to:
//   const res = consumeWalletRedirect();
//   if (res?.method === "spc_signMessage" && !res.error) {
//     const { signature, pubkey } = parseSignResult(res.result);
//   }
/** True when running as an installed PWA (display-mode standalone). */
function isStandalonePwa() {
    if (typeof window === "undefined")
        return false;
    return (window.matchMedia("(display-mode: standalone)").matches ||
        navigator.standalone === true);
}
/**
 * True when the popup flow should be avoided: a standalone PWA on Safari
 * (which drops `window.opener`). Chrome PWAs keep `window.opener`, so they can
 * keep using the popup flow.
 */
function shouldUseRedirectFlow() {
    if (typeof window === "undefined")
        return false;
    const ua = navigator.userAgent;
    return (isStandalonePwa() &&
        /safari/i.test(ua) &&
        !/chrome|chromium|crios|edg/i.test(ua));
}
function currentRedirectUri() {
    const url = new URL(window.location.href);
    url.searchParams.delete("spc_response");
    return url.toString();
}
function buildRedirectUrl(method, params, walletUrl, returnUri) {
    const id = `spc_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const request = {
        id,
        method,
        params,
        origin: typeof window !== "undefined" ? window.location.origin : "",
    };
    const query = new URLSearchParams({
        spc_request: encodeURIComponent(JSON.stringify(request)),
        redirect_uri: returnUri,
    });
    return `${walletUrl}/dapp/connect?${query.toString()}`;
}
/**
 * Low-level redirect request. Navigates the current page to TriWallet; it will
 * return to `returnUri` (defaults to the current URL, minus any stale
 * `spc_response`) with the result in the `spc_response` query param.
 */
function redirectRequest(method, params = [], walletUrl = exports.TRIWALLET_URL, returnUri, message) {
    if (typeof window === "undefined")
        return;
    sessionStorage.setItem(REDIRECT_METHOD_KEY, method);
    if (message != null) {
        sessionStorage.setItem(REDIRECT_MESSAGE_KEY, message);
    }
    else {
        sessionStorage.removeItem(REDIRECT_MESSAGE_KEY);
    }
    window.location.href = buildRedirectUrl(method, params, walletUrl, returnUri ?? currentRedirectUri());
}
/** Navigate to TriWallet to request accounts, returning via redirect. */
function redirectConnect(walletUrl = exports.TRIWALLET_URL) {
    redirectRequest("spc_requestAccounts", [], walletUrl);
}
/** Navigate to TriWallet to sign `message`, returning via redirect. */
function redirectSignMessage(message, walletUrl = exports.TRIWALLET_URL) {
    redirectRequest("spc_signMessage", [message], walletUrl, undefined, message);
}
/** Navigate to TriWallet to send a transaction, returning via redirect. */
function redirectSendTransaction(params, walletUrl = exports.TRIWALLET_URL) {
    redirectRequest("spc_sendTransaction", [params], walletUrl);
}
/**
 * Read a `spc_response` from the URL after returning from TriWallet, then clear
 * it from the URL and sessionStorage. Returns null when there is nothing to do.
 */
function consumeWalletRedirect() {
    if (typeof window === "undefined")
        return null;
    const params = new URLSearchParams(window.location.search);
    const spcResponse = params.get("spc_response");
    if (!spcResponse)
        return null;
    const method = sessionStorage.getItem(REDIRECT_METHOD_KEY);
    const message = sessionStorage.getItem(REDIRECT_MESSAGE_KEY);
    // Clean up the URL and sessionStorage before resuming.
    params.delete("spc_response");
    const qs = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    sessionStorage.removeItem(REDIRECT_METHOD_KEY);
    sessionStorage.removeItem(REDIRECT_MESSAGE_KEY);
    if (!method)
        return null;
    let response;
    try {
        response = JSON.parse(decodeURIComponent(spcResponse));
    }
    catch {
        return { method, error: "Invalid wallet response" };
    }
    if (response.error) {
        return { method, error: response.error.message ?? "Wallet request rejected" };
    }
    return { method, result: response.result, message: message ?? undefined };
}
// ── Provider class ──────────────────────────────────────────────────────────
class TriWalletProvider {
    walletUrl;
    connectedAccounts = [];
    started = false;
    constructor(config = {}) {
        this.walletUrl = config.walletUrl ?? exports.TRIWALLET_URL;
    }
    init() {
        if (this.started)
            return;
        listenForWalletResponses();
        this.started = true;
    }
    async requestAccounts() {
        const accounts = (await connectToTriWallet(this.walletUrl, "spc_requestAccounts"));
        this.connectedAccounts = accounts;
        return accounts;
    }
    async signMessage(message) {
        return connectToTriWallet(this.walletUrl, "spc_signMessage", [message]);
    }
    async sendTransaction(params) {
        return connectToTriWallet(this.walletUrl, "spc_sendTransaction", [params]);
    }
    async signTypedData(data) {
        return connectToTriWallet(this.walletUrl, "spc_signTypedData", [data]);
    }
    async hasSbt(address, tokenType) {
        return connectToTriWallet(this.walletUrl, "spc_hasSbt", [address, tokenType]);
    }
    async resolveSpName(name) {
        return connectToTriWallet(this.walletUrl, "spc_resolveName", [name]);
    }
    async createDid(address) {
        return connectToTriWallet(this.walletUrl, "spc_createDid", [address]);
    }
    /** How the wallet controls `address`: single key or a threshold group. */
    async getAccountKind(address) {
        return connectToTriWallet(this.walletUrl, "spc_getAccountKind", [address]);
    }
    /**
     * Ask the wallet to open an MPC session (biometric/step-up handled inside
     * the wallet). Returns the non-secret session summary — never the token.
     */
    async openMpcSession(params = {}) {
        return connectToTriWallet(this.walletUrl, "spc_openMpcSession", [params]);
    }
    get accounts() {
        return this.connectedAccounts;
    }
}
exports.TriWalletProvider = TriWalletProvider;
//# sourceMappingURL=triwallet.js.map