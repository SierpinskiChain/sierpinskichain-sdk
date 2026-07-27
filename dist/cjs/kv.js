"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KvStore = void 0;
/**
 * KVStore — simple key-value contract interaction.
 * All apps use setKey/getKey/incrCounter as the universal contract storage pattern.
 */
class KvStore {
    client;
    address;
    constructor(client, address) {
        this.client = client;
        this.address = address;
    }
    /** Write a key-value pair to contract state */
    async setKey(key, value) {
        const result = await this.client.rpc("callContract", { contract: this.address, action: "setKey", args: `${key}|${value}` });
        return result.result ?? 0;
    }
    /** Read a key from contract state — returns null if not found */
    async getKey(key) {
        const result = await this.client.rpc("queryContract", { contract: this.address, action: "readState", args: key });
        return result.output ?? null;
    }
    /** Increment a counter in contract state */
    async incrCounter(key, delta = 1) {
        const current = parseInt((await this.getKey(key)) ?? "0", 10);
        const next = current + delta;
        await this.setKey(key, String(next));
        return next;
    }
}
exports.KvStore = KvStore;
//# sourceMappingURL=kv.js.map