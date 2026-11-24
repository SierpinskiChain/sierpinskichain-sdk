import { describe, test, expect } from "bun:test";
import { toAddress, toAddressV2, pubkeyToAddressV2, toAddressVersioned, isValidAddress, V2_ADDRESS_LEN } from "./wallet-slip0010.js";

// Deterministic key from a fixed seed, shared with the Zig node KAT.
const seed = new Uint8Array(32);
for (let i = 0; i < 32; i++) seed[i] = i;

// Mirrors `masterFromSeed`/`derivePath` usage elsewhere: the KAT key is the
// master key of `seed`, so derive it through the same public helpers.
import { masterFromSeed, toPublicKeyBytes } from "./wallet-slip0010.js";

describe("address v2 (128-bit, dual-accept)", () => {
  const key = masterFromSeed(seed);

  test("v2 is 22 Base58 chars + .sp", () => {
    const addr = toAddressV2(key);
    expect(addr.endsWith(".sp")).toBe(true);
    expect(addr.length).toBe(V2_ADDRESS_LEN + 3);
    expect(isValidAddress(addr)).toBe(true);
  });

  test("v1 remains 12 chars + .sp", () => {
    const addr = toAddress(key);
    expect(addr.length).toBe(15);
    expect(isValidAddress(addr)).toBe(true);
  });

  test("suffix-less bodies are rejected", () => {
    expect(isValidAddress("DsjCjoYEQ5qd")).toBe(false);
  });

  test("versioned selector", () => {
    expect(toAddressVersioned(key, 1)).toBe(toAddress(key));
    expect(toAddressVersioned(key, 2)).toBe(toAddressV2(key));
  });

  test("cross-language KAT matches the Zig implementation", () => {
    // `address.pubkeyToAddressV2` in the Zig node, for pubkey[i] = i.
    // This locks node/SDK parity for the wide address derivation.
    const raw = new Uint8Array(32);
    for (let i = 0; i < 32; i++) raw[i] = i;
    expect(pubkeyToAddressV2(raw)).toBe("6twJ7NGdpFm73sgy4jbmtp.sp");
    expect(toPublicKeyBytes(key).length).toBe(32);
  });
});
