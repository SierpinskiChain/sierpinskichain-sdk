import type { SierpinskiClient } from "./client.js";

export interface TokenInfo {
  address: string; // .sp contract address
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
}

/**
 * SRC-20 Token Client — high-level API for fungible token contracts.
 * All methods call the WASM contract via the Sierpinski node's RPC.
 */
export class TokenClient {
  constructor(
    private client: SierpinskiClient,
    public readonly address: string, // .sp contract address
  ) {}

  /** Call a contract function by name with pipe-delimited args */
  private async call(fn: string, args: string): Promise<number> {
    const result = await this.client.rpc<{
      result?: number;
      accepted?: boolean;
      output?: string;
    }>("callContract", {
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
  async init(rootAddress: string): Promise<number> {
    return this.call("init", rootAddress);
  }

  /** Get balance of an address */
  async balanceOf(address: string): Promise<bigint> {
    const result = await this.client.rpc<{ output?: string }>(
      "callContract",
      { contract: this.address, action: "balanceOf", args: address },
    );
    return BigInt(result.output ?? "0");
  }

  /** Get total supply */
  async totalSupply(): Promise<bigint> {
    const result = await this.client.rpc<{ output?: string }>(
      "callContract",
      { contract: this.address, action: "totalSupply" },
    );
    return BigInt(result.output ?? "0");
  }

  /** Transfer tokens */
  async transfer(to: string, amount: string | bigint): Promise<number> {
    return this.call("transfer", `${to}|${amount}`);
  }

  /** Mint tokens (requires minter role) */
  async mint(to: string, amount: string | bigint): Promise<number> {
    return this.call("mint", `${to}|${amount}`);
  }

  /** Burn tokens */
  async burn(amount: string | bigint): Promise<number> {
    return this.call("burn", `${amount}`);
  }

  /** Approve spender */
  async approve(spender: string, amount: string | bigint): Promise<number> {
    return this.call("approve", `${spender}|${amount}`);
  }

  /** Transfer from an approved address */
  async transferFrom(
    from: string,
    to: string,
    amount: string | bigint,
  ): Promise<number> {
    return this.call("transferFrom", `${from}|${to}|${amount}`);
  }

  /** Pause all transfers (admin) */
  async pause(): Promise<number> {
    return this.call("pause", "");
  }

  /** Unpause transfers (admin) */
  async unpause(): Promise<number> {
    return this.call("unpause", "");
  }

  /** Freeze an address (admin) */
  async freeze(address: string): Promise<number> {
    return this.call("freeze", address);
  }

  /** Unfreeze an address (admin) */
  async unfreeze(address: string): Promise<number> {
    return this.call("unfreeze", address);
  }

  /** Get token info (name, symbol, decimals) */
  async getInfo(): Promise<TokenInfo> {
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

/**
 * Create a TokenClient for a deployed SRC-20 token contract.
 */
export function tokenClient(
  client: SierpinskiClient,
  contractAddress: string,
): TokenClient {
  return new TokenClient(client, contractAddress);
}
