"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { HdWallet } from "./wallet.js";
export function validateMnemonicPhrase(phrase) {
    const words = phrase.trim().split(/\s+/).filter(Boolean);
    if (words.length !== 16)
        return null;
    return HdWallet.fromMnemonic(words) ? words : null;
}
export function createGeneratedWallet(name = "Wallet 1") {
    const wallet = HdWallet.generate();
    return {
        id: crypto.randomUUID(),
        name,
        mnemonic: wallet.mnemonic,
        accounts: [{ index: 0, address: wallet.address(0) }],
        activeAccountIndex: 0,
        createdAt: Date.now(),
    };
}
export function createWalletFromMnemonic(name, phrase) {
    const words = validateMnemonicPhrase(phrase);
    if (!words)
        return null;
    const wallet = HdWallet.fromMnemonic(words);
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
export function WalletPanel(props) {
    const active = useMemo(() => props.wallets.find((wallet) => wallet.id === props.activeWalletId) ?? null, [props.wallets, props.activeWalletId]);
    const [draftTo, setDraftTo] = useState("");
    const [draftAmount, setDraftAmount] = useState("");
    const [importText, setImportText] = useState("");
    const [revealBackup, setRevealBackup] = useState(false);
    const maskedMnemonic = useMemo(() => {
        if (!active)
            return "";
        const words = active.mnemonic.split(/\s+/);
        return `${words.slice(0, 2).join(" ")} •••• ${words.slice(-2).join(" ")}`;
    }, [active]);
    return (_jsxs("section", { className: "src-wallet-panel", children: [_jsxs("header", { className: "src-wallet-header", children: [_jsx("h2", { children: "Connect Wallet" }), _jsx("p", { children: "Mnemonic-first wallet UX for Sierpinski testnet." })] }), _jsxs("div", { className: "src-wallet-grid", children: [_jsxs("article", { className: "src-wallet-card", children: [_jsx("h3", { children: "Accounts" }), _jsx("button", { type: "button", onClick: () => props.onCreateWallet("Wallet"), children: "Create Wallet" }), _jsx("textarea", { placeholder: "Paste a 12/24-word BIP39 or 16/17-word mnemonic", value: importText, onChange: (event) => setImportText(event.currentTarget.value) }), _jsx("button", { type: "button", onClick: () => props.onImportWallet(importText, "Imported Wallet"), children: "Import Wallet" }), _jsx("ul", { children: props.wallets.map((wallet) => (_jsx("li", { children: _jsxs("button", { type: "button", onClick: () => props.onSelectWallet(wallet.id), children: [wallet.name, " \u00B7 ", wallet.accounts[wallet.activeAccountIndex]?.address ?? "-"] }) }, wallet.id))) })] }), _jsxs("article", { className: "src-wallet-card", children: [_jsx("h3", { children: "Send" }), _jsx("input", { placeholder: "Recipient .sp address", value: draftTo, onChange: (e) => setDraftTo(e.currentTarget.value) }), _jsx("input", { placeholder: "Amount", value: draftAmount, onChange: (e) => setDraftAmount(e.currentTarget.value) }), _jsx("button", { type: "button", onClick: () => props.onSend(draftTo, draftAmount), children: "Send" }), _jsx("h3", { children: "Receive" }), _jsx("p", { children: active?.accounts[active.activeAccountIndex]?.address ?? "No active wallet" })] }), _jsxs("article", { className: "src-wallet-card", children: [_jsx("h3", { children: "Mnemonic Backup Center" }), _jsx("p", { children: revealBackup ? active?.mnemonic ?? "No active wallet" : maskedMnemonic || "No active wallet" }), _jsx("button", { type: "button", onClick: () => setRevealBackup((value) => !value), children: revealBackup ? "Hide Recovery Phrase" : "Reveal Recovery Phrase" }), _jsx("p", { children: "Store your phrase offline. Anyone with it controls your funds." })] }), _jsxs("article", { className: "src-wallet-card", children: [_jsx("h3", { children: "Activity" }), _jsx("ul", { children: props.activity.map((item) => (_jsxs("li", { children: [item.kind, " ", item.amount, " \u00B7 ", item.status] }, item.hash))) })] })] })] }));
}
//# sourceMappingURL=wallet-ui.js.map