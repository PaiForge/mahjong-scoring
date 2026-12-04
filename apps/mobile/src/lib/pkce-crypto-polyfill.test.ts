import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  installPkceCrypto,
  type PkceCryptoHost,
  type PkceCryptoSource,
} from "./pkce-crypto-polyfill";

const source: PkceCryptoSource = {
  getRandomValues: (array) => {
    array.fill(7);
    return array;
  },
  digestSha256: (data) =>
    Promise.resolve(
      new Uint8Array(
        createHash("sha256")
          .update(
            ArrayBuffer.isView(data)
              ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
              : new Uint8Array(data),
          )
          .digest(),
      ).buffer,
    ),
};

/** 補った後の `subtle.digest` を呼ぶ */
function digestOf(host: PkceCryptoHost) {
  const subtle = host.crypto?.subtle as {
    digest: (
      algorithm: string | { name: string },
      data: BufferSource,
    ) => Promise<ArrayBuffer>;
  };
  return subtle.digest;
}

describe("installPkceCrypto", () => {
  it("crypto が無ければ、2 つを持つ crypto を置く", () => {
    const host: PkceCryptoHost = {};
    installPkceCrypto(host, source);
    expect(host.crypto?.getRandomValues).toBe(source.getRandomValues);
    expect(host.crypto?.subtle).toBeDefined();
  });

  it("randomUUID だけを持つ crypto に足し、randomUUID を残す（このアプリの起動時の状態）", () => {
    const randomUUID = () => "00000000-0000-4000-8000-000000000000";
    const existing: NonNullable<PkceCryptoHost["crypto"]> & {
      randomUUID: () => string;
    } = { randomUUID };
    const host: PkceCryptoHost = { crypto: existing };
    installPkceCrypto(host, source);
    expect(host.crypto).toBe(existing);
    expect(existing.randomUUID).toBe(randomUUID);
    expect(host.crypto?.getRandomValues).toBe(source.getRandomValues);
  });

  it("既にあるものは差し替えない（ブラウザ）", () => {
    const getRandomValues = <T>(array: T) => array;
    const subtle = { digest: () => Promise.resolve(new ArrayBuffer(0)) };
    const host: PkceCryptoHost = { crypto: { getRandomValues, subtle } };
    installPkceCrypto(host, source);
    expect(host.crypto?.getRandomValues).toBe(getRandomValues);
    expect(host.crypto?.subtle).toBe(subtle);
  });

  it("補った digest は SHA-256 を返す（名前は文字列でもオブジェクトでも、大文字小文字に依らない）", async () => {
    const host: PkceCryptoHost = {};
    installPkceCrypto(host, source);
    const data = new TextEncoder().encode("verifier");
    const expected = createHash("sha256").update("verifier").digest("hex");
    for (const algorithm of ["SHA-256", "sha-256", { name: "SHA-256" }]) {
      const hash = await digestOf(host)(algorithm, data);
      expect(Buffer.from(hash).toString("hex")).toBe(expected);
    }
  });

  it("補った digest は SHA-256 以外を拒む", async () => {
    const host: PkceCryptoHost = {};
    installPkceCrypto(host, source);
    await expect(digestOf(host)("SHA-1", new Uint8Array([1]))).rejects.toThrow(
      "unsupported algorithm SHA-1",
    );
  });
});
