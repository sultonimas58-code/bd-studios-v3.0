import { ed25519 } from "@noble/curves/ed25519";
import { sha256 } from "@noble/hashes/sha256";

export const TOKEN_TTL_SECONDS = 72 * 60 * 60; // Legacy constant retained for compatibility.\nexport const ALLOWED_TOKEN_DURATIONS_DAYS = Object.freeze([3, 7, 30, 100] as const);
const SESSION_STORAGE_KEY = "bd-studios-access-session-v1";
const REDEEMED_STORAGE_KEY = "bd-studios-redeemed-tokens-v1";
const CORE_LENGTH = 51;
const SIGNATURE_HEX_LENGTH = 128;
const DEFAULT_TOKEN_SIGNING_PUBLIC_KEY = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAYAxQ4dYJfm46ofZc+DEZgRdDw3tZ94sUW5YdXvKfpDk=\n-----END PUBLIC KEY-----";
const ED25519_SPKI_PREFIX = [0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00];

export type TokenValidation =
  | { ok: true; token: string; issuedAt: number; expiresAt: number; tokenHash: string }
  | { ok: false; reason: "invalid" | "expired" | "future" | "used" | "unconfigured" | "unsupported" | "storage" };

export interface AccessSession {
  token: string;
  tokenHash: string;
  issuedAt: number;
  expiresAt: number;
}

function normalizedPublicKey(): string {
  return (process.env.NEXT_PUBLIC_TOKEN_SIGNING_PUBLIC_KEY || DEFAULT_TOKEN_SIGNING_PUBLIC_KEY).replace(/\\n/g, "\n").trim();
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function hexToBytes(value: string): Uint8Array {
  return Uint8Array.from(value.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
}

function readPublicKeyDer(): Uint8Array | null {
  const pem = normalizedPublicKey();
  if (!pem) return null;
  const encoded = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, "")
    .replace(/-----END PUBLIC KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null;
  try {
    return base64ToBytes(encoded);
  } catch {
    return null;
  }
}

function readRawEd25519PublicKey(publicKeyDer: Uint8Array): Uint8Array | null {
  if (
    publicKeyDer.length !== ED25519_SPKI_PREFIX.length + 32 ||
    !ED25519_SPKI_PREFIX.every((byte, index) => publicKeyDer[index] === byte)
  ) return null;
  return publicKeyDer.slice(ED25519_SPKI_PREFIX.length);
}

function getStoredRedeemedTokens(): string[] {
  try {
    const value = localStorage.getItem(REDEEMED_STORAGE_KEY);
    const parsed: unknown = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

function markRedeemed(tokenHash: string): boolean {
  try {
    const current = getStoredRedeemedTokens();
    if (current.includes(tokenHash)) return false;
    localStorage.setItem(REDEEMED_STORAGE_KEY, JSON.stringify([...current.slice(-999), tokenHash]));
    return true;
  } catch {
    return false;
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = sha256(new TextEncoder().encode(value));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function validateAccessToken(input: string, nowMs = Date.now()): Promise<TokenValidation> {
  const token = input.trim().toUpperCase();
  if (!/^BD-[A-Z0-9]+[A-F0-9]{128}$/.test(token)) return { ok: false, reason: "invalid" };

  const body = token.slice(3);
  const core = body.slice(0, -SIGNATURE_HEX_LENGTH);
  const signatureHex = body.slice(-SIGNATURE_HEX_LENGTH);
  if (core.length !== CORE_LENGTH || !/^[A-Z0-9]+$/.test(core)) return { ok: false, reason: "invalid" };

  const publicKeyDer = readPublicKeyDer();
  if (!publicKeyDer) return { ok: false, reason: "unconfigured" };
  const rawPublicKey = readRawEd25519PublicKey(publicKeyDer);
  if (!rawPublicKey) return { ok: false, reason: "unconfigured" };

  const signatureBytes = hexToBytes(signatureHex);
  const message = new TextEncoder().encode(core);
  let signatureIsValid: boolean;
  try {
    if (globalThis.crypto?.subtle) {
      try {
        const publicKeyData = Uint8Array.from(publicKeyDer).buffer as ArrayBuffer;
        const signatureData = Uint8Array.from(signatureBytes).buffer as ArrayBuffer;
        const publicKey = await globalThis.crypto.subtle.importKey(
          "spki",
          publicKeyData,
          { name: "Ed25519" },
          false,
          ["verify"],
        );
        signatureIsValid = await globalThis.crypto.subtle.verify(
          { name: "Ed25519" },
          publicKey,
          signatureData,
          message,
        );
      } catch {
        signatureIsValid = ed25519.verify(signatureBytes, message, rawPublicKey);
      }
    } else {
      signatureIsValid = ed25519.verify(signatureBytes, message, rawPublicKey);
    }
  } catch {
    return { ok: false, reason: "unsupported" };
  }
  if (!signatureIsValid) return { ok: false, reason: "invalid" };

  const timestamps = core.slice(-14);
  if (!/^[0-9A-Z]{14}$/.test(timestamps)) return { ok: false, reason: "invalid" };
  const issuedAt = Number.parseInt(timestamps.slice(0, 7), 36);
  const expiresAt = Number.parseInt(timestamps.slice(7), 36);
  if (!Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(expiresAt)) return { ok: false, reason: "invalid" };
  const durationSeconds = expiresAt - issuedAt;\n  const allowedDurations = ALLOWED_TOKEN_DURATIONS_DAYS.map((days) => days * 24 * 60 * 60);\n  if (!allowedDurations.includes(durationSeconds)) return { ok: false, reason: "invalid" };
  const nowSeconds = Math.floor(nowMs / 1000);
  if (issuedAt > nowSeconds + 300) return { ok: false, reason: "future" };
  if (nowSeconds >= expiresAt) return { ok: false, reason: "expired" };

  return { ok: true, token, issuedAt, expiresAt, tokenHash: await sha256Hex(token) };
}

export async function restoreAccessSession(): Promise<AccessSession | null> {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const stored: unknown = JSON.parse(raw);
    if (!stored || typeof stored !== "object" || !("token" in stored) || typeof stored.token !== "string") {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    const validation = await validateAccessToken(stored.token);
    if (!validation.ok) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    if (
      "tokenHash" in stored && typeof stored.tokenHash === "string" && stored.tokenHash !== validation.tokenHash
    ) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    const session: AccessSession = {
      token: validation.token,
      tokenHash: validation.tokenHash,
      issuedAt: validation.issuedAt,
      expiresAt: validation.expiresAt,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    if (!getStoredRedeemedTokens().includes(session.tokenHash)) {
      const current = getStoredRedeemedTokens();
      localStorage.setItem(REDEEMED_STORAGE_KEY, JSON.stringify([...current.slice(-999), session.tokenHash]));
    }
    return session;
  } catch {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Storage may be disabled; return to the access screen.
    }
    return null;
  }
}

export async function redeemAccessToken(input: string): Promise<TokenValidation> {
  const validation = await validateAccessToken(input);
  if (!validation.ok) return validation;
  if (getStoredRedeemedTokens().includes(validation.tokenHash)) return { ok: false, reason: "used" };
  if (!markRedeemed(validation.tokenHash)) return { ok: false, reason: "storage" };
  try {
    const session: AccessSession = {
      token: validation.token,
      tokenHash: validation.tokenHash,
      issuedAt: validation.issuedAt,
      expiresAt: validation.expiresAt,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    return validation;
  } catch {
    return { ok: false, reason: "storage" };
  }
}

export function logoutAccessSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // The access gate remains locked in memory even if local storage is unavailable.
  }
}
