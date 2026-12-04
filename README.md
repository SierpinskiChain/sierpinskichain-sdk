# @sierpinskichain/sdk

TypeScript SDK for Sierpinski RPC and WebSocket APIs.

## Install

```bash
npm install @sierpinskichain/sdk
```

## Quick Start

```ts
import { SierpinskiClient } from "@sierpinskichain/sdk";

const client = new SierpinskiClient({
  nodeUrl: "https://wallet.testnet.sierpinskichain.com",
  authToken: process.env.SIERPINSKI_RPC_TOKEN,
});

const info = await client.getNodeInfo();
console.log(info.blockHeight);
```

## React Hooks

```ts
import { useBalance } from "@sierpinskichain/sdk/hooks";
```

`react` is an optional peer dependency only needed when importing `@sierpinskichain/sdk/hooks`.

## Umbrella Subpath Imports

Install only the SDK package and import feature surfaces via subpaths:

```ts
import { HdWallet } from "@sierpinskichain/sdk/wallet";
import { ContractClient } from "@sierpinskichain/sdk/contract";
import { StorageClient } from "@sierpinskichain/sdk/storage";
import { AiClient } from "@sierpinskichain/sdk/ai";
import { WalletPanel } from "@sierpinskichain/sdk/wallet-ui";
import { MpcClient, createMpcSigner } from "@sierpinskichain/sdk/mpc";
```

## MPC (threshold signing)

MPC accounts sign the same `SignedTx` / `SignedContractCall` shapes as
single-key accounts, so node submission is unchanged:

```ts
import { MpcClient, createMpcSigner, transferEnvelope } from "@sierpinskichain/sdk/mpc";

const client = new MpcClient({
  coordinatorUrl: "https://mpc.bank.example",
  authToken: deviceToken,
});
client.openSession({ autoApprove: true });

const signer = createMpcSigner({
  account: "HGu5FQ9mxrbSjGHEaAHJWMV3FiuvjsNwZAixDuNkRJNS.sp",
  groupPubkeyHex: "00…1f", // 32-byte FROST group key
  policyId: "group:42",
  client,
});

const tx = await signer.signTransaction("HGu5FQ9mxrbSjGHEaAHJWMV3FiuvjsNwZAixDuNkRJNS.sp", recipient, 1_000n, nonce);
await spc.sendTransaction(tx);
```

The SDK does **not** implement FROST. Round participation is delegated to an
audited `FrostDeviceBackend`; without one it fails closed with
`BACKEND_UNAVAILABLE`. The mnemonic is a backup-encryption key (`mpc-backup`),
not a share, and can be rotated without changing the address.

## TriWallet (dApp wallet connection)

TriWallet supports two transports, exported from `@sierpinskichain/sdk/triwallet`:

1. **Popup** — `connectTriWallet`, `signMessageWithTriWallet`, etc. open TriWallet as a popup and communicate via `postMessage`.
2. **Redirect** — for installed PWAs and Safari "Add to Dock" apps, where the popup loses its `window.opener` and cannot respond.

### Redirect flow (Safari PWAs)

Detect when to use it, navigate to TriWallet, then read the result when it navigates back:

```ts
import {
  shouldUseRedirectFlow,
  redirectConnect,
  redirectSignMessage,
  consumeWalletRedirect,
  parseSignResult,
} from "@sierpinskichain/sdk/triwallet";

if (shouldUseRedirectFlow()) {
  // Instead of a popup, navigate the whole page to TriWallet:
  redirectSignMessage(nonce);
}

// On the page TriWallet returns to (same URL + ?spc_response=...):
const res = consumeWalletRedirect(); // null when nothing to consume
if (res?.error) {
  console.error(res.error);
} else if (res?.method === "spc_signMessage") {
  const { signature, pubkey } = parseSignResult(res.result);
  console.log({ signature, pubkey, message: res.message });
}
```

Available helpers:

- `isStandalonePwa()` — is the app running as an installed PWA?
- `shouldUseRedirectFlow()` — standalone PWA on Safari (popup won't work).
- `redirectConnect()` — request accounts via redirect.
- `redirectSignMessage(message)` — sign a message via redirect.
- `redirectSendTransaction(params)` — send a transaction via redirect.
- `redirectRequest(method, params, walletUrl?, returnUri?)` — generic redirect for any `DappMethod`.
- `consumeWalletRedirect()` — read and clear the `spc_response` result from the URL.
- `parseSignResult(raw)` — normalize TriWallet's sign response (it returns a JSON-encoded string; this handles both string and object shapes). For a v3 account it also returns `pq`, the ML-DSA half of the same signature: concatenate `pubkey ‖ pq.pqPubkey` and `signature ‖ pq.pqSignature` to build the hybrid caller-auth envelope.

## Release Channels

- `next`: release candidates (`x.y.z-rc.n`)
- `latest`: stable public release

See `docs/sdk-public-release.md` for release process.

## Published Examples

The npm package includes runnable examples under:

- `examples/`
- `examples/wallet-ui.tsx` for `WalletPanel` integration
