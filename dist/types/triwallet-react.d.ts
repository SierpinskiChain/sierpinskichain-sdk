/**
 * TriWallet React bindings — hooks and components for dApp integration.
 *
 * Usage:
 *   import { TriWalletListener } from "@sierpinskichain/sdk/triwallet-react";
 *   <TriWalletListener />
 *
 *   import { useTriWallet } from "@sierpinskichain/sdk/triwallet-react";
 *   const { connect, accounts, isConnecting, error } = useTriWallet();
 */
import { type ReactNode } from "react";
import type { TriWalletConnectResult } from "./triwallet.js";
import type { AccountKind } from "./mpc-types.js";
export interface TriWalletState {
    accounts: string[];
    isConnecting: boolean;
    error: string | null;
    /** `unknown` until the dApp asks the wallet (`spc_getAccountKind`). */
    accountKind: AccountKind | "unknown";
    /** True while a biometric/quorum step-up is in flight. */
    stepUpPending: boolean;
    connect: (walletUrl?: string, challenge?: string) => Promise<TriWalletConnectResult>;
    disconnect: () => void;
    setAccountKind: (kind: AccountKind | "unknown") => void;
    setStepUpPending: (pending: boolean) => void;
}
interface TriWalletContextValue extends TriWalletState {
    ready: boolean;
}
export interface TriWalletProviderProps {
    children: ReactNode;
}
export declare function TriWalletProvider({ children }: TriWalletProviderProps): import("react").JSX.Element;
export declare function useTriWalletContext(): TriWalletContextValue;
export declare function useTriWallet(): TriWalletState;
export declare function TriWalletListener(): null;
export {};
//# sourceMappingURL=triwallet-react.d.ts.map