import crypto from "node:crypto";

export const LOGIN_MAX_ATTEMPTS = 8;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

export const RESET_MAX_ATTEMPTS = 5;
export const RESET_WINDOW_MS = 15 * 60 * 1000;
export const RESET_WINDOW_SECONDS = 15 * 60;

export const AUTH_UNAVAILABLE_MESSAGE =
  "Authentication service is temporarily unavailable. Please try again shortly.";

interface MemoryBucket {
  windowStart: number;
  count: number;
}

const memoryStore = new Map<string, MemoryBucket>();

const IPV4_OR_IPV6_REGEX = /^[0-9a-fA-F:.]{3,45}$/;

function sanitizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const firstHop = raw.split(",")[0]?.trim() ?? "";
  if (!firstHop || !IPV4_OR_IPV6_REGEX.test(firstHop)) {
    return null;
  }
  return firstHop;
}

/**
 * Extracts client IP.
 * When running on Vercel, trusts ONLY Vercel-controlled headers
 * (x-vercel-forwarded-for, then x-real-ip) and never falls back to
 * user-controllable cf-connecting-ip or x-forwarded-for.
 */
export function extractClientIp(
  headerSource: Pick<Headers, "get">,
  isVercel = Boolean(process.env.VERCEL)
): string {
  if (isVercel) {
    return (
      sanitizeIpCandidate(headerSource.get("x-vercel-forwarded-for")) ??
      sanitizeIpCandidate(headerSource.get("x-real-ip")) ??
      "unknown"
    );
  }

  return (
    sanitizeIpCandidate(headerSource.get("x-vercel-forwarded-for")) ??
    sanitizeIpCandidate(headerSource.get("cf-connecting-ip")) ??
    sanitizeIpCandidate(headerSource.get("x-real-ip")) ??
    sanitizeIpCandidate(headerSource.get("x-forwarded-for")) ??
    "unknown"
  );
}

export function hashRateLimitKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

/**
 * Atomic in-memory check-and-consume for fixed/sliding window fast path.
 */
export function consumeMemoryRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
  now = Date.now()
): { allowed: boolean; count: number; retryAfterSeconds: number } {
  const existing = memoryStore.get(key);

  if (!existing || existing.windowStart + windowMs <= now) {
    memoryStore.set(key, { windowStart: now, count: 1 });
    return { allowed: true, count: 1, retryAfterSeconds: 0 };
  }

  const nextCount = existing.count + 1;
  existing.count = nextCount;
  memoryStore.set(key, existing);

  if (nextCount > maxAttempts) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.windowStart + windowMs - now) / 1000)
    );
    return { allowed: false, count: nextCount, retryAfterSeconds };
  }

  return { allowed: true, count: nextCount, retryAfterSeconds: 0 };
}

export function clearMemoryAttempts(key: string): void {
  memoryStore.delete(key);
}

export interface RateLimitRpcResponse {
  data?: unknown;
  error?: { message?: string } | null;
}

function isValidRpcPayload(
  data: unknown
): data is { allowed: boolean; retry_after_seconds?: number } {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof (data as { allowed?: unknown }).allowed === "boolean"
  );
}

/**
 * Evaluates Postgres rate-limit RPC responses with strict production fail-closed
 * semantics and explicit local-development fallback only when not in production.
 */
export function evaluateRateLimitRpcResponses(params: {
  ipRpc: RateLimitRpcResponse;
  targetRpc: RateLimitRpcResponse;
  isProduction: boolean;
}): { allowed: boolean; usedFallback: boolean; error?: string } {
  const { ipRpc, targetRpc, isProduction } = params;

  const hasError = Boolean(ipRpc.error || targetRpc.error);
  const hasInvalidData =
    !isValidRpcPayload(ipRpc.data) || !isValidRpcPayload(targetRpc.data);

  if (hasError || hasInvalidData) {
    if (isProduction) {
      return {
        allowed: false,
        usedFallback: false,
        error: AUTH_UNAVAILABLE_MESSAGE,
      };
    }
    return { allowed: true, usedFallback: true };
  }

  const ipData = ipRpc.data as { allowed: boolean; retry_after_seconds?: number };
  const targetData = targetRpc.data as {
    allowed: boolean;
    retry_after_seconds?: number;
  };

  if (!ipData.allowed || !targetData.allowed) {
    const waitSec = Math.max(
      ipData.retry_after_seconds ?? 60,
      targetData.retry_after_seconds ?? 60
    );
    const waitMin = Math.max(1, Math.ceil(waitSec / 60));
    return {
      allowed: false,
      usedFallback: false,
      error: `Too many attempts. Please wait ${waitMin} minute${waitMin === 1 ? "" : "s"} and try again.`,
    };
  }

  return { allowed: true, usedFallback: false };
}
