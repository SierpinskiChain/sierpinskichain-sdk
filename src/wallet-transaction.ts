/**
 * Signed transaction format, matching the Zig wallet SignedTx struct.
 * All hex strings are lowercase.
 */
import { sign, toPublicKeyBytes, verify } from "./wallet-slip0010.js";
import type { HdKey } from "./wallet-slip0010.js";
import { blake3 } from "@noble/hashes/blake3";

export interface SignedTx {
  /** Sender .sp address */
  from: string;
  /** Recipient .sp address */
  to: string;
  /** Transfer amount in micro-SPC */
  amount: bigint;
  /** Monotonically increasing nonce (per sender) */
  nonce: bigint;
  /** 64-byte ed25519 signature, lowercase hex */
  signature: string;
  /** 32-byte sender public key, lowercase hex */
  pubkey: string;
}

/** The bytes that are signed: from(15) + to(15) + amount(8 LE) + nonce(8 LE) */
export function signingBytes(from: string, to: string, amount: bigint, nonce: bigint): Uint8Array {
  const buf = new Uint8Array(46);
  const enc = new TextEncoder();
  buf.set(enc.encode(from.slice(0, 15)), 0);
  buf.set(enc.encode(to.slice(0, 15)), 15);
  const view = new DataView(buf.buffer);
  view.setBigUint64(30, amount, true /* little-endian */);
  view.setBigUint64(38, nonce, true /* little-endian */);
  return buf;
}

/** Sign a transfer and return a SignedTx. */
export function signTransaction(
  key: HdKey,
  from: string,
  to: string,
  amount: bigint,
  nonce: bigint,
): SignedTx {
  const msg = signingBytes(from, to, amount, nonce);
  const sig = sign(key, msg);
  const pub = toPublicKeyBytes(key);
  return {
    from,
    to,
    amount,
    nonce,
    signature: toHex(sig),
    pubkey: toHex(pub),
  };
}

/** Verify a SignedTx signature. Returns true if valid. */
export function verifyTransaction(tx: SignedTx): boolean {
  try {
    const msg = signingBytes(tx.from, tx.to, tx.amount, tx.nonce);
    const sig = fromHex(tx.signature);
    const pub = fromHex(tx.pubkey);
    return verify(sig, msg, pub);
  } catch {
    return false;
  }
}

// ── Hex helpers ───────────────────────────────────────────────────────────────

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error("invalid hex string");
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// ── Contract call signing ──────────────────────────────────────────────────

export interface SignedContractCall {
  caller_pubkey: string;
  caller_signature: string;
  caller_ts_ms: number;
  caller_nonce: number;
}

/** Build the signing message: Blake3(contract_sp || method || args || ts LE u64 || nonce LE u64) */
export function contractCallSigningBytes(
  contractSp: string,
  method: string,
  args: string,
  timestampMs: number,
  nonce: number,
): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [
    enc.encode(contractSp),
    enc.encode(method),
    enc.encode(args),
  ];
  const tsBuf = new Uint8Array(8);
  new DataView(tsBuf.buffer).setBigUint64(0, BigInt(timestampMs), true);
  parts.push(tsBuf);
  const nonceBuf = new Uint8Array(8);
  new DataView(nonceBuf.buffer).setBigUint64(0, BigInt(nonce), true);
  parts.push(nonceBuf);

  const totalLen = parts.reduce((s, p) => s + p.length, 0);
  const msg = new Uint8Array(totalLen);
  let off = 0;
  for (const p of parts) { msg.set(p, off); off += p.length; }
  return blake3(msg);
}

/** Sign a contract call. Returns the auth params to attach to the RPC request. */
export function signContractCall(
  key: HdKey,
  contractSp: string,
  method: string,
  args: string,
  nonce: number,
): SignedContractCall {
  const ts = Date.now();
  const msg = contractCallSigningBytes(contractSp, method, args, ts, nonce);
  const sig = sign(key, msg);
  const pub = toPublicKeyBytes(key);
  return {
    caller_pubkey: toHex(pub),
    caller_signature: toHex(sig),
    caller_ts_ms: ts,
    caller_nonce: nonce,
  };
}
