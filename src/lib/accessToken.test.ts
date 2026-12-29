import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync, sign, webcrypto } from "node:crypto";
import { TOKEN_TTL_SECONDS, validateAccessToken } from "./accessToken";

const fixedNow = 1_800_000_000_000;
const issuedAt = Math.floor(fixedNow / 1000) - 120;
const expiresAt = issuedAt + TOKEN_TTL_SECONDS;
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();

function timestamp(value: number): string {
  return value.toString(36).toUpperCase().padStart(7, "0");
}

function makeToken(issue = issuedAt, expiry = expiresAt): string {
  const legacyCore = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789ABCDEFG".slice(0, 37);
  const core = `${legacyCore}${timestamp(issue)}${timestamp(expiry)}`;
  const signature = sign(null, Buffer.from(core, "utf8"), privateKey).toString("hex");
  return `BD-${core}${signature}`;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_TOKEN_SIGNING_PUBLIC_KEY", publicPem);
  vi.stubGlobal("crypto", webcrypto);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("BD signed access token", () => {
  it("accepts a valid Ed25519 token and exposes its signed 72-hour expiry", async () => {
    const result = await validateAccessToken(makeToken(), fixedNow);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.issuedAt).toBe(issuedAt);
      expect(result.expiresAt).toBe(expiresAt);
      expect(result.expiresAt - result.issuedAt).toBe(72 * 60 * 60);
    }
  });

  it.each([3, 7, 30, 100])("accepts a valid signed %i-day license", async (days) => {
    const expiry = issuedAt + days * 24 * 60 * 60;
    const result = await validateAccessToken(makeToken(issuedAt, expiry), fixedNow);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.expiresAt - result.issuedAt).toBe(days * 24 * 60 * 60);
  });

  it("rejects unsupported license durations", async () => {
    const result = await validateAccessToken(makeToken(issuedAt, issuedAt + 5 * 24 * 60 * 60), fixedNow);
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a token at its expiry time", async () => {
    const result = await validateAccessToken(makeToken(), expiresAt * 1000);
    expect(result).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a signature changed after signing", async () => {
    const valid = makeToken();
    const altered = `${valid.slice(0, 14)}${valid[14] === "A" ? "B" : "A"}${valid.slice(15)}`;
    const result = await validateAccessToken(altered, fixedNow);
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects old-format tokens without signed expiry fields", async () => {
    const oldCore = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789ABCDEFG".slice(0, 37);
    const oldSignature = sign(null, Buffer.from(oldCore, "utf8"), privateKey).toString("hex");
    const result = await validateAccessToken(`BD-${oldCore}${oldSignature}`, fixedNow);
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("falls back to pure-JS Ed25519 when Web Crypto does not support Ed25519", async () => {
    const subtle = webcrypto.subtle;
    vi.stubGlobal("crypto", {
      subtle: {
        digest: subtle.digest.bind(subtle),
        importKey: vi.fn().mockRejectedValue(new Error("Ed25519 is not supported")),
      },
    });
    const result = await validateAccessToken(makeToken(), fixedNow);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.tokenHash).toHaveLength(64);
  });

  it("falls back when Web Crypto is unavailable", async () => {
    vi.stubGlobal("crypto", undefined);
    const result = await validateAccessToken(makeToken(), fixedNow);
    expect(result.ok).toBe(true);
  });

  it("rejects a tampered signature in the pure-JS fallback", async () => {
    const subtle = webcrypto.subtle;
    vi.stubGlobal("crypto", {
      subtle: {
        digest: subtle.digest.bind(subtle),
        importKey: vi.fn().mockRejectedValue(new Error("Ed25519 is not supported")),
      },
    });
    const valid = makeToken();
    const altered = `${valid.slice(0, -1)}${valid.endsWith("0") ? "1" : "0"}`;
    const result = await validateAccessToken(altered, fixedNow);
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("accepts a token signed by the repository generator key with no public-key env", async () => {
    vi.stubEnv("NEXT_PUBLIC_TOKEN_SIGNING_PUBLIC_KEY", "");
    const generatorFixture = "BD-01PU5P320XLM271536VRGXQ0115853Q20KJ270TRO8SO0TRTSSO4a1a057f37ac64718a9a9c8478eb386f879a398a17653d80e43041c554e0730c917a5ce8a11ea5d72a2cb8be05df93811e375609cc7a720a4389761b856e3e07";
    const result = await validateAccessToken(generatorFixture, fixedNow);
    expect(result.ok).toBe(true);
  });
});
