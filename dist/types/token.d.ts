import type { SierpinskiClient } from "./client.js";
export interface TokenInfo {
    address: string;
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
}
/**
 * SRC-20 Token Client — high-level API for fungible token contracts.
 * All methods call the WASM contract via the Sierpinski node's RPC.
 */
export declare class TokenClient {
    private client;
    readonly address: string;
    constructor(client: SierpinskiClient, address: string);
    /** Call a contract function by name with pipe-delimited args */
    private call;
    /** Initialize the token contract (admin only, call once) */
    init(rootAddress: string): Promise<number>;
    /** Get balance of an address */
    balanceOf(address: string): Promise<bigint>;
    /** Get total supply */
    totalSupply(): Promise<bigint>;
    /** Transfer tokens */
    transfer(to: string, amount: string | bigint): Promise<number>;
    /** Mint tokens (requires minter role) */
    mint(to: string, amount: string | bigint): Promise<number>;
    /** Burn tokens */
    burn(amount: string | bigint): Promise<number>;
    /** Approve spender */
    approve(spender: string, amount: string | bigint): Promise<number>;
    /** Transfer from an approved address */
    transferFrom(from: string, to: string, amount: string | bigint): Promise<number>;
    /** Pause all transfers (admin) */
    pause(): Promise<number>;
    /** Unpause transfers (admin) */
    unpause(): Promise<number>;
    /** Freeze an address (admin) */
    freeze(address: string): Promise<number>;
    /** Unfreeze an address (admin) */
    unfreeze(address: string): Promise<number>;
    /** Get token info (name, symbol, decimals) */
    getInfo(): Promise<TokenInfo>;
}
/**
 * Create a TokenClient for a deployed SRC-20 token contract.
 */
export declare function tokenClient(client: SierpinskiClient, contractAddress: string): TokenClient;
//# sourceMappingURL=token.d.ts.map