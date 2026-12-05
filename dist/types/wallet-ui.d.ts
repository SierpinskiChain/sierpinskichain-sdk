export type WalletAccount = {
    index: number;
    address: string;
};
export type WalletRecord = {
    id: string;
    name: string;
    mnemonic: string;
    accounts: WalletAccount[];
    activeAccountIndex: number;
    createdAt: number;
};
export type WalletActivity = {
    hash: string;
    kind: "send" | "receive";
    amount: string;
    status: "pending" | "confirmed" | "failed";
    timestamp: number;
};
export type WalletPanelProps = {
    wallets: WalletRecord[];
    activeWalletId: string | null;
    activity: WalletActivity[];
    onCreateWallet: (name?: string) => void;
    onImportWallet: (mnemonic: string, name?: string) => void;
    onSelectWallet: (walletId: string) => void;
    onSend: (to: string, amount: string) => void;
};
export declare function validateMnemonicPhrase(phrase: string): string[] | null;
export declare function createGeneratedWallet(name?: string): WalletRecord;
export declare function createWalletFromMnemonic(name: string, phrase: string): WalletRecord | null;
export declare function WalletPanel(props: WalletPanelProps): import("react").JSX.Element;
//# sourceMappingURL=wallet-ui.d.ts.map