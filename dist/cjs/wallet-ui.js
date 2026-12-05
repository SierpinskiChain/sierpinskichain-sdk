"use strict";
"use client";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMnemonicPhrase = validateMnemonicPhrase;
exports.createGeneratedWallet = createGeneratedWallet;
exports.createWalletFromMnemonic = createWalletFromMnemonic;
exports.WalletPanel = WalletPanel;
const jsx_runtime_1 = require("react/jsx-runtime");
const react_1 = require("react");
const wallet_js_1 = require("./wallet.js");
function validateMnemonicPhrase(phrase) {
    const words = phrase.trim().split(/\s+/).filter(Boolean);
    if (words.length !== 16)
        return null;
    return wallet_js_1.HdWallet.fromMnemonic(words) ? words : null;
}
function createGeneratedWallet(name = "Wallet 1") {
    const wallet = wallet_js_1.HdWallet.generate();
    return {
        id: crypto.randomUUID(),
        name,
        mnemonic: wallet.mnemonic,
        accounts: [{ index: 0, address: wallet.address(0) }],
        activeAccountIndex: 0,
        createdAt: Date.now(),
    };
}
function createWalletFromMnemonic(name, phrase) {
    const words = validateMnemonicPhrase(phrase);
    if (!words)
        return null;
    const wallet = wallet_js_1.HdWallet.fromMnemonic(words);
    if (!wallet)
        return null;
    return {
        id: crypto.randomUUID(),
        name,
        mnemonic: wallet.mnemonic,
        accounts: [{ index: 0, address: wallet.address(0) }],
        activeAccountIndex: 0,
        createdAt: Date.now(),
    };
}
function WalletPanel(props) {
    const active = (0, react_1.useMemo)(() => props.wallets.find((wallet) => wallet.id === props.activeWalletId) ?? null, [props.wallets, props.activeWalletId]);
    const [draftTo, setDraftTo] = (0, react_1.useState)("");
    const [draftAmount, setDraftAmount] = (0, react_1.useState)("");
    const [importText, setImportText] = (0, react_1.useState)("");
    const [revealBackup, setRevealBackup] = (0, react_1.useState)(false);
    const maskedMnemonic = (0, react_1.useMemo)(() => {
        if (!active)
            return "";
        const words = active.mnemonic.split(/\s+/);
        return `${words.slice(0, 2).join(" ")} •••• ${words.slice(-2).join(" ")}`;
    }, [active]);
    return ((0, jsx_runtime_1.jsxs)("section", { className: "src-wallet-panel", children: [(0, jsx_runtime_1.jsxs)("header", { className: "src-wallet-header", children: [(0, jsx_runtime_1.jsx)("h2", { children: "Connect Wallet" }), (0, jsx_runtime_1.jsx)("p", { children: "Mnemonic-first wallet UX for Sierpinski testnet." })] }), (0, jsx_runtime_1.jsxs)("div", { className: "src-wallet-grid", children: [(0, jsx_runtime_1.jsxs)("article", { className: "src-wallet-card", children: [(0, jsx_runtime_1.jsx)("h3", { children: "Accounts" }), (0, jsx_runtime_1.jsx)("button", { type: "button", onClick: () => props.onCreateWallet("Wallet"), children: "Create Wallet" }), (0, jsx_runtime_1.jsx)("textarea", { placeholder: "Paste a 12/24-word BIP39 or 16/17-word mnemonic", value: importText, onChange: (event) => setImportText(event.currentTarget.value) }), (0, jsx_runtime_1.jsx)("button", { type: "button", onClick: () => props.onImportWallet(importText, "Imported Wallet"), children: "Import Wallet" }), (0, jsx_runtime_1.jsx)("ul", { children: props.wallets.map((wallet) => ((0, jsx_runtime_1.jsx)("li", { children: (0, jsx_runtime_1.jsxs)("button", { type: "button", onClick: () => props.onSelectWallet(wallet.id), children: [wallet.name, " \u00B7 ", wallet.accounts[wallet.activeAccountIndex]?.address ?? "-"] }) }, wallet.id))) })] }), (0, jsx_runtime_1.jsxs)("article", { className: "src-wallet-card", children: [(0, jsx_runtime_1.jsx)("h3", { children: "Send" }), (0, jsx_runtime_1.jsx)("input", { placeholder: "Recipient .sp address", value: draftTo, onChange: (e) => setDraftTo(e.currentTarget.value) }), (0, jsx_runtime_1.jsx)("input", { placeholder: "Amount", value: draftAmount, onChange: (e) => setDraftAmount(e.currentTarget.value) }), (0, jsx_runtime_1.jsx)("button", { type: "button", onClick: () => props.onSend(draftTo, draftAmount), children: "Send" }), (0, jsx_runtime_1.jsx)("h3", { children: "Receive" }), (0, jsx_runtime_1.jsx)("p", { children: active?.accounts[active.activeAccountIndex]?.address ?? "No active wallet" })] }), (0, jsx_runtime_1.jsxs)("article", { className: "src-wallet-card", children: [(0, jsx_runtime_1.jsx)("h3", { children: "Mnemonic Backup Center" }), (0, jsx_runtime_1.jsx)("p", { children: revealBackup ? active?.mnemonic ?? "No active wallet" : maskedMnemonic || "No active wallet" }), (0, jsx_runtime_1.jsx)("button", { type: "button", onClick: () => setRevealBackup((value) => !value), children: revealBackup ? "Hide Recovery Phrase" : "Reveal Recovery Phrase" }), (0, jsx_runtime_1.jsx)("p", { children: "Store your phrase offline. Anyone with it controls your funds." })] }), (0, jsx_runtime_1.jsxs)("article", { className: "src-wallet-card", children: [(0, jsx_runtime_1.jsx)("h3", { children: "Activity" }), (0, jsx_runtime_1.jsx)("ul", { children: props.activity.map((item) => ((0, jsx_runtime_1.jsxs)("li", { children: [item.kind, " ", item.amount, " \u00B7 ", item.status] }, item.hash))) })] })] })] }));
}
//# sourceMappingURL=wallet-ui.js.map