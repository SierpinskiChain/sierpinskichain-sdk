"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenClient = void 0;
exports.tokenClient = tokenClient;
/**
 * SRC-20 Token Client — high-level API for fungible token contracts.
 * All methods call the WASM contract via the Sierpinski node's RPC.
 */
class TokenClient {
    client;
    address;
    constructor(client, address) {
        this.client = client;
        this.address = address;
    }
    /** Call a contract function by name with pipe-delimited args */
    async call(fn, args) {
        const result = await this.client.rpc("callContract", {
            contract: this.address,
            action: fn,
            args,
        });
        if (result.output != null) {
            // View functions write output to the WASM output buffer
            return parseInt(result.output, 10) || 0;
        }
        return result.result ?? 0;
    }
    /** Initialize the token contract (admin only, call once) */
    async init(rootAddress) {
        return this.call("init", rootAddress);
    }
    /** Get balance of an address */
    async balanceOf(address) {
        const result = await this.client.rpc("callContract", { contract: this.address, action: "balanceOf", args: address });
        return BigInt(result.output ?? "0");
    }
    /** Get total supply */
    async totalSupply() {
        const result = await this.client.rpc("callContract", { contract: this.address, action: "totalSupply" });
        return BigInt(result.output ?? "0");
    }
    /** Transfer tokens */
    async transfer(to, amount) {
        return this.call("transfer", `${to}|${amount}`);
    }
    /** Mint tokens (requires minter role) */
    async mint(to, amount) {
        return this.call("mint", `${to}|${amount}`);
    }
    /** Burn tokens */
    async burn(amount) {
        return this.call("burn", `${amount}`);
    }
    /** Approve spender */
    async approve(spender, amount) {
        return this.call("approve", `${spender}|${amount}`);
    }
    /** Transfer from an approved address */
    async transferFrom(from, to, amount) {
        return this.call("transferFrom", `${from}|${to}|${amount}`);
    }
    /** Pause all transfers (admin) */
    async pause() {
        return this.call("pause", "");
    }
    /** Unpause transfers (admin) */
    async unpause() {
        return this.call("unpause", "");
    }
    /** Freeze an address (admin) */
    async freeze(address) {
        return this.call("freeze", address);
    }
    /** Unfreeze an address (admin) */
    async unfreeze(address) {
        return this.call("unfreeze", address);
    }
    /** Get token info (name, symbol, decimals) */
    async getInfo() {
        const ts = await this.totalSupply();
        // Note: name/symbol/decimals are set during init and not queryable via
        // standard SRC-20 view functions. They are stored in the contract state.
        return {
            address: this.address,
            name: "SRC-20 Token",
            symbol: "TOKEN",
            decimals: 6,
            totalSupply: ts.toString(),
        };
    }
}
exports.TokenClient = TokenClient;
/**
 * Create a TokenClient for a deployed SRC-20 token contract.
 */
function tokenClient(client, contractAddress) {
    return new TokenClient(client, contractAddress);
}
//# sourceMappingURL=token.js.map