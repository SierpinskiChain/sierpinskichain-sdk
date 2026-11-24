"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signContractCallWithMpc = exports.signTransactionWithMpc = exports.sealClientShare = exports.UnavailableDeviceBackend = exports.createMpcSigner = exports.MpcSigner = exports.decodeSealedShare = exports.encodeSealedShare = exports.sealedShareSecrets = exports.unwrapClientShare = exports.derivePasscodeKey = exports.derivePrfWrapKey = exports.getPrfOutput = exports.createPrfCredential = exports.isPlatformAuthenticatorAvailable = exports.isWebAuthnAvailable = exports.MpcClient = void 0;
/**
 * MPC (threshold signing) barrel — `@sierpinskichain/sdk/mpc`.
 *
 * Additive surface: single-key signing is unchanged. An MPC account signs the
 * same `SignedTx` / `SignedContractCall` shapes, so node submission and app
 * code do not branch on the account kind.
 */
__exportStar(require("./mpc-types.js"), exports);
__exportStar(require("./mpc-envelope.js"), exports);
__exportStar(require("./mpc-backup.js"), exports);
var mpc_client_js_1 = require("./mpc-client.js");
Object.defineProperty(exports, "MpcClient", { enumerable: true, get: function () { return mpc_client_js_1.MpcClient; } });
var mpc_webauthn_js_1 = require("./mpc-webauthn.js");
Object.defineProperty(exports, "isWebAuthnAvailable", { enumerable: true, get: function () { return mpc_webauthn_js_1.isWebAuthnAvailable; } });
Object.defineProperty(exports, "isPlatformAuthenticatorAvailable", { enumerable: true, get: function () { return mpc_webauthn_js_1.isPlatformAuthenticatorAvailable; } });
Object.defineProperty(exports, "createPrfCredential", { enumerable: true, get: function () { return mpc_webauthn_js_1.createPrfCredential; } });
Object.defineProperty(exports, "getPrfOutput", { enumerable: true, get: function () { return mpc_webauthn_js_1.getPrfOutput; } });
Object.defineProperty(exports, "derivePrfWrapKey", { enumerable: true, get: function () { return mpc_webauthn_js_1.derivePrfWrapKey; } });
Object.defineProperty(exports, "derivePasscodeKey", { enumerable: true, get: function () { return mpc_webauthn_js_1.derivePasscodeKey; } });
Object.defineProperty(exports, "unwrapClientShare", { enumerable: true, get: function () { return mpc_webauthn_js_1.unwrapClientShare; } });
Object.defineProperty(exports, "sealedShareSecrets", { enumerable: true, get: function () { return mpc_webauthn_js_1.sealedShareSecrets; } });
Object.defineProperty(exports, "encodeSealedShare", { enumerable: true, get: function () { return mpc_webauthn_js_1.encodeSealedShare; } });
Object.defineProperty(exports, "decodeSealedShare", { enumerable: true, get: function () { return mpc_webauthn_js_1.decodeSealedShare; } });
var wallet_frost_js_1 = require("./wallet-frost.js");
Object.defineProperty(exports, "MpcSigner", { enumerable: true, get: function () { return wallet_frost_js_1.MpcSigner; } });
Object.defineProperty(exports, "createMpcSigner", { enumerable: true, get: function () { return wallet_frost_js_1.createMpcSigner; } });
Object.defineProperty(exports, "UnavailableDeviceBackend", { enumerable: true, get: function () { return wallet_frost_js_1.UnavailableDeviceBackend; } });
Object.defineProperty(exports, "sealClientShare", { enumerable: true, get: function () { return wallet_frost_js_1.sealClientShare; } });
var wallet_transaction_js_1 = require("./wallet-transaction.js");
Object.defineProperty(exports, "signTransactionWithMpc", { enumerable: true, get: function () { return wallet_transaction_js_1.signTransactionWithMpc; } });
Object.defineProperty(exports, "signContractCallWithMpc", { enumerable: true, get: function () { return wallet_transaction_js_1.signContractCallWithMpc; } });
//# sourceMappingURL=mpc.js.map