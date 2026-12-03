export { SierpinskiClient, RpcResponseError, RpcHttpError, RpcNetworkError, } from "./client.js";
export { HdWallet } from "./wallet.js";
export { toAddress, toAddressV2, toAddressVersioned, pubkeyToAddressV1, pubkeyToAddressV2, addressAliases, addressVersionOf, isValidAddress, V2_ADDRESS_LEN, } from "./wallet-slip0010.js";
export { entropyToMnemonicBip39, mnemonicToEntropyBip39, isValidBip39Mnemonic, mnemonicToSeedBip39, BIP39_WORDLIST, BIP39_WORD_COUNT, bip39WordIndex, BIP39_MAX_MNEMONIC_WORDS, BIP39_SEED_LEN, BIP39_PBKDF2_ROUNDS, } from "./bip39.js";
export { ContractClient } from "./contract.js";
export { StorageClient } from "./storage.js";
export { AiClient } from "./ai.js";
export { TokenClient, tokenClient } from "./token.js";
export { KvStore } from "./kv.js";
export { signContractCall, signContractCallWithWallet, signTransactionWithMpc, signContractCallWithMpc, contractCallSigningMessage, signingBytes, signingBytesV2, signTransaction, verifyTransaction, signCallerAuth, toHex, fromHex, } from "./wallet-transaction.js";
export { SIG_VERSION_LEGACY, SIG_VERSION_V2, SIG_VERSION_V3, SIG_VERSION_V4, DOMAIN_PREFIX, DOMAIN_PREFIX_V3, DomainTag, transferPreimage, tokenTransferPreimage, callerAuthPreimage, transferPreimageV3, tokenTransferPreimageV3, callerAuthPreimageV3, callerAuthSigningBytesLegacy, mpcThresholdPreimage, issuerIdFromPublicKey, } from "./domain.js";
// ── Post-quantum signing ─────────────────────────────────────────────────────
export { PQ_ALG, V3_ADDRESS_LEN, V3_FULL_LEN, addressV3, isV3Address, derivePqKey, pqSign, pqVerify, signTransferPq, verifyTransferPq, } from "./wallet-pq.js";
// ── MPC (threshold signing) ──────────────────────────────────────────────────
export { MpcClient } from "./mpc-client.js";
export { MpcError, isMpcError, asMpcError, normalizeMpcErrorCode, MPC_ERROR_CODES, MPC_ERROR_STATUS, MPC_SIGN_KINDS, MPC_STEP_UP_MODES, MAX_SIGNERS, } from "./mpc-types.js";
export { envelopePreimage, computeBindingHash, withBinding, assertClientBinding, transferEnvelope, tokenTransferEnvelope, contractCallEnvelope, treasuryExecEnvelope, randomRequestId, } from "./mpc-envelope.js";
export { deriveBackupKey, sealBytes, openBytes, exportShareBackup, importShareBackup, verifyShareBackup, rotateBackupMnemonic, createBackupSet, verifyBackupSet, encodeBackupSet, decodeBackupSet, shareAad, BACKUP_VERSION, } from "./mpc-backup.js";
export { isWebAuthnAvailable, isPlatformAuthenticatorAvailable, createPrfCredential, getPrfOutput, derivePrfWrapKey, derivePasscodeKey, unwrapClientShare, sealedShareSecrets, encodeSealedShare, decodeSealedShare, } from "./mpc-webauthn.js";
export { MpcSigner, createMpcSigner, UnavailableDeviceBackend, sealClientShare, } from "./wallet-frost.js";
// ── Legacy (v1 → v2) migration planner/journal ──────────────────────────────
export { amountAfterFee, contractCallMessage, journalProgress, markStep, nativeMigrationPreimage, newJournal, planMigration, resumeJournal, stepKey, tokenTransferArgs, transferFee, DEFAULT_FEE_BP, V1_ADDRESS_LEN, V2_FULL_LEN, } from "./legacy-migration.js";
export { V3_FULL_LEN as PQ_MIGRATION_V3_FULL_LEN, planPqMigration, newPqJournal, resumePqJournal, markPqStep, pqJournalProgress, pqStepKey, } from "./pq-migration.js";
export { pqAccountAddress, signContractCallPq } from "./wallet-pq.js";
export { KEM_WRAP_VERSION, KEM_ID_MLKEM768, EK_LEN as KEM_EK_LEN, CT_LEN as KEM_CT_LEN, OVERHEAD as KEM_OVERHEAD, generateKemKeyPair, wrapSecret, unwrapSecret, rewrapSecret, envelopePlaintextLen as kemEnvelopePlaintextLen, envelopeLen as kemEnvelopeLen, bytesToBase64, base64ToBytes, } from "./kem-wrap.js";
//# sourceMappingURL=index.js.map