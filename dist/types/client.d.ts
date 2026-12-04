/**
 * SierpinskiClient — typed JSON-RPC HTTP client + WebSocket event stream.
 *
 * HTTP: plain fetch() for queries (Bun + Node 18+ compatible).
 * WebSocket: optional; auto-reconnects on disconnect.
 */
import type { SierpinskiClientConfig, NodeInfo, Block, Transaction, BalanceResult, SendTxResult, NodeEvent, EventHandler, UnsubscribeFn, SubscriptionTopic, CreateEscrowParams, EscrowActionParams, ResolveDisputeParams, GetEscrowParams, EscrowRecord, EscrowMutationResult, EscrowEvent, EscrowEventFilter, SignedTx, CreateMultisigParams, CreateMultisigResult, MultisigAccount, ProposeMultisigTxParams, ProposeMultisigTxResult, ApproveMultisigTxParams, ApproveMultisigTxResult, ExecuteMultisigTxParams, ExecuteMultisigTxResult, GetMultisigPendingTxsParams, MultisigPendingTx, CancelMultisigTxParams, RevokeMultisigApprovalParams, MultisigActionResult } from "./types.js";
export declare class RpcResponseError extends Error {
    readonly code: number;
    readonly data?: unknown;
    constructor(code: number, message: string, data?: unknown);
}
export declare class RpcHttpError extends Error {
    readonly status: number;
    readonly url: string;
    constructor(status: number, url: string);
}
export declare class RpcNetworkError extends Error {
    readonly cause: unknown;
    constructor(message: string, cause: unknown);
}
export declare class SierpinskiClient {
    #private;
    constructor(config: SierpinskiClientConfig);
    /** Fetch node metadata (version, height, peers, sync status). */
    getNodeInfo(): Promise<NodeInfo>;
    /** Fetch block by height. */
    getBlock(height: number): Promise<Block>;
    /** Fetch the latest block. */
    getLatestBlock(): Promise<Block>;
    /** Fetch transaction by hash. */
    getTransaction(txHash: string): Promise<Transaction>;
    /** Get balance for a .sp address. Returns micro-SPC as bigint. */
    getBalance(address: string): Promise<bigint>;
    /** Get full balance result including address echo. */
    getBalanceFull(address: string): Promise<BalanceResult>;
    /** Broadcast a signed transaction. */
    sendTransaction(tx: SignedTx): Promise<SendTxResult>;
    /** Generic JSON-RPC call for SDK extension packages. */
    rpc<T>(method: string, params?: unknown): Promise<T>;
    /**
     * Get the chain ID (e.g. "spr:chain-1"). Derived from the node's numeric
     * `chainId`, which is also the value bound into v2 signing preimages.
     */
    chainId(): Promise<string>;
    /** Get current block height. */
    blockNumber(): Promise<number>;
    /** Get all token balances for an address. */
    getBalances(address: string): Promise<Array<{
        address: string;
        name: string;
        symbol: string;
        balance: string;
        decimals: number;
    }>>;
    /** Get all transactions for an address. */
    getAccountTransactions(address: string): Promise<Array<{
        hash: string;
        from: string;
        to: string;
        amount: string;
        token: string;
        timestamp: number;
        status: string;
        finalityLevel: number;
        fee: string;
    }>>;
    /**
     * Get registered .sp names for an address.
     *
     * Calls the node's `getNames` reverse index (owner → names). Returns `[]`
     * when the address owns no names or the node predates the index.
     */
    getSpNames(address: string): Promise<Array<{
        name: string;
        owner: string;
        registeredAt: string;
        expiresAt: string;
    }>>;
    /**
     * Resolve a `.sp` name to the full address it points at (v1/v2/v3).
     * Returns `null` when the name is not registered.
     */
    resolveName(name: string): Promise<string | null>;
    /** Get KYC SBTs for an address. */
    getSbts(address: string): Promise<Array<{
        sbt_id: number;
        type: string;
        issuer: string;
        level: string;
        expires_at: number;
    }>>;
    createEscrow(params: CreateEscrowParams): Promise<EscrowMutationResult>;
    fundEscrow(params: EscrowActionParams): Promise<EscrowMutationResult>;
    releaseEscrow(params: EscrowActionParams): Promise<EscrowMutationResult>;
    refundEscrow(params: EscrowActionParams): Promise<EscrowMutationResult>;
    disputeEscrow(params: EscrowActionParams): Promise<EscrowMutationResult>;
    resolveDispute(params: ResolveDisputeParams): Promise<EscrowMutationResult>;
    getEscrow(params: GetEscrowParams): Promise<EscrowRecord>;
    subscribeEscrowEvents(filter: EscrowEventFilter, handler: EventHandler<EscrowEvent>): UnsubscribeFn;
    /** Subscribe to real-time node events. Returns unsubscribe function. */
    subscribe<T extends NodeEvent>(topic: SubscriptionTopic, handler: EventHandler<T>): UnsubscribeFn;
    /** Disconnect WebSocket and cancel reconnect timer. */
    disconnect(): void;
    createMultisig(params: CreateMultisigParams): Promise<CreateMultisigResult>;
    getMultisigAccount(account_id: number): Promise<MultisigAccount>;
    proposeMultisigTx(params: ProposeMultisigTxParams): Promise<ProposeMultisigTxResult>;
    approveMultisigTx(params: ApproveMultisigTxParams): Promise<ApproveMultisigTxResult>;
    executeMultisigTx(params: ExecuteMultisigTxParams): Promise<ExecuteMultisigTxResult>;
    getMultisigPendingTxs(params: GetMultisigPendingTxsParams): Promise<MultisigPendingTx[]>;
    cancelMultisigTx(params: CancelMultisigTxParams): Promise<MultisigActionResult>;
    revokeMultisigApproval(params: RevokeMultisigApprovalParams): Promise<MultisigActionResult>;
    get wsConnected(): boolean;
}
//# sourceMappingURL=client.d.ts.map