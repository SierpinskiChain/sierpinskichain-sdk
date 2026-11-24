export declare function randomBytes(n: number): Uint8Array;
export declare function bytesToBase64(bytes: Uint8Array): string;
export declare function base64ToBytes(value: string): Uint8Array;
export declare function bytesToBase64Url(bytes: Uint8Array): string;
/** Copy into a plain `ArrayBuffer`-backed view for WebCrypto `BufferSource`. */
export declare function own(bytes: Uint8Array): Uint8Array<ArrayBuffer>;
export declare function concatBytes(parts: Uint8Array[]): Uint8Array;
export declare const UTF8: TextEncoder;
//# sourceMappingURL=mpc-bytes.d.ts.map