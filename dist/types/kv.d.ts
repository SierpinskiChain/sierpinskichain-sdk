import type { SierpinskiClient } from "./client.js";
/**
 * KVStore — simple key-value contract interaction.
 * All apps use setKey/getKey/incrCounter as the universal contract storage pattern.
 */
export declare class KvStore {
    private client;
    readonly address: string;
    constructor(client: SierpinskiClient, address: string);
    /** Write a key-value pair to contract state */
    setKey(key: string, value: string): Promise<number>;
    /** Read a key from contract state — returns null if not found */
    getKey(key: string): Promise<string | null>;
    /** Increment a counter in contract state */
    incrCounter(key: string, delta?: number): Promise<number>;
}
//# sourceMappingURL=kv.d.ts.map