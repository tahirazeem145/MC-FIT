import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { isVercelProduction } from "../src/lib/security/headers.ts";
import {
  AUTH_UNAVAILABLE_MESSAGE,
  clearMemoryAttempts,
  consumeMemoryRateLimit,
  evaluateRateLimitRpcResponses,
  extractClientIp,
  hashRateLimitKey,
  LOGIN_MAX_ATTEMPTS,
  RESET_MAX_ATTEMPTS,
} from "../src/lib/security/rate-limit-core.ts";

test("extractClientIp enforces Vercel-only headers on Vercel and ignores spoofed forwarded headers", () => {
  const spoofedOnVercel = new Headers({
    "cf-connecting-ip": "1.1.1.1",
    "x-forwarded-for": "9.9.9.9",
  });
  assert.equal(extractClientIp(spoofedOnVercel, true), "unknown");

  const vercelHeader = new Headers({
    "x-vercel-forwarded-for": "198.51.100.77",
    "x-real-ip": "203.0.113.5",
    "x-forwarded-for": "1.2.3.4",
  });
  assert.equal(extractClientIp(vercelHeader, true), "198.51.100.77");

  const vercelRealIpOnly = new Headers({
    "x-real-ip": "203.0.113.9",
    "x-forwarded-for": "1.2.3.4",
  });
  assert.equal(extractClientIp(vercelRealIpOnly, true), "203.0.113.9");

  const malformed = new Headers({
    "x-vercel-forwarded-for": "<script>alert(1)</script>",
    "x-real-ip": "not-an-ip!!",
  });
  assert.equal(extractClientIp(malformed, true), "unknown");
  assert.equal(extractClientIp(new Headers(), true), "unknown");
});

test("evaluateRateLimitRpcResponses fails closed in production on RPC errors or invalid data", () => {
  const dbErrorRes = evaluateRateLimitRpcResponses({
    ipRpc: { data: null, error: { message: "connection refused" } },
    targetRpc: { data: { allowed: true }, error: null },
    isProduction: true,
  });
  assert.equal(dbErrorRes.allowed, false);
  assert.equal(dbErrorRes.usedFallback, false);
  assert.equal(dbErrorRes.error, AUTH_UNAVAILABLE_MESSAGE);

  const targetErrorRes = evaluateRateLimitRpcResponses({
    ipRpc: { data: { allowed: true }, error: null },
    targetRpc: { data: null, error: { message: "PGRST202" } },
    isProduction: true,
  });
  assert.equal(targetErrorRes.allowed, false);
  assert.equal(targetErrorRes.error, AUTH_UNAVAILABLE_MESSAGE);

  const invalidPayloadRes = evaluateRateLimitRpcResponses({
    ipRpc: { data: null, error: null },
    targetRpc: { data: { allowed: true }, error: null },
    isProduction: true,
  });
  assert.equal(invalidPayloadRes.allowed, false);
  assert.equal(invalidPayloadRes.error, AUTH_UNAVAILABLE_MESSAGE);
});

test("evaluateRateLimitRpcResponses allows fallback only outside Vercel production and fails closed in Vercel production", () => {
  const localStartFallback = evaluateRateLimitRpcResponses({
    ipRpc: { data: null, error: { message: "PGRST202" } },
    targetRpc: { data: null, error: { message: "PGRST202" } },
    isProduction: isVercelProduction({ NODE_ENV: "production" }),
  });
  assert.equal(localStartFallback.allowed, true);
  assert.equal(localStartFallback.usedFallback, true);

  const previewFallback = evaluateRateLimitRpcResponses({
    ipRpc: { data: null, error: { message: "PGRST202" } },
    targetRpc: { data: null, error: { message: "PGRST202" } },
    isProduction: isVercelProduction({
      NODE_ENV: "production",
      VERCEL_ENV: "preview",
    }),
  });
  assert.equal(previewFallback.allowed, true);
  assert.equal(previewFallback.usedFallback, true);

  const vercelProdBlockedOnError = evaluateRateLimitRpcResponses({
    ipRpc: { data: null, error: { message: "PGRST202" } },
    targetRpc: { data: { allowed: true }, error: null },
    isProduction: isVercelProduction({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
    }),
  });
  assert.equal(vercelProdBlockedOnError.allowed, false);
  assert.equal(vercelProdBlockedOnError.usedFallback, false);
  assert.equal(vercelProdBlockedOnError.error, AUTH_UNAVAILABLE_MESSAGE);

  const prodBlocked = evaluateRateLimitRpcResponses({
    ipRpc: { data: { allowed: false, retry_after_seconds: 120 }, error: null },
    targetRpc: { data: { allowed: true }, error: null },
    isProduction: isVercelProduction({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
    }),
  });
  assert.equal(prodBlocked.allowed, false);
  assert.match(prodBlocked.error ?? "", /Too many attempts/);
});

test("hashRateLimitKey produces fixed 32-char SHA-256 hex without leaking raw PII", () => {
  const hash1 = hashRateLimitKey("login:ip:203.0.113.5");
  const hash2 = hashRateLimitKey("login:ip:203.0.113.5");
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 32);
  assert.equal(/^[0-9a-f]{32}$/.test(hash1), true);
  assert.equal(hash1.includes("203.0.113.5"), false);
});

test("consumeMemoryRateLimit enforces thresholds under simultaneous bursts and resets on expiry or login success", async () => {
  const ipKey = "test:concurrent:ip";
  const targetKey = "test:concurrent:target";
  const windowMs = 60_000;
  const now = 5_000_000;
  clearMemoryAttempts(ipKey);
  clearMemoryAttempts(targetKey);

  const results = await Promise.all(
    Array.from({ length: 20 }, () =>
      Promise.resolve(
        consumeMemoryRateLimit(ipKey, LOGIN_MAX_ATTEMPTS, windowMs, now)
      )
    )
  );
  assert.equal(results.filter((r) => r.allowed).length, LOGIN_MAX_ATTEMPTS);
  assert.equal(results.filter((r) => !r.allowed).length, 20 - LOGIN_MAX_ATTEMPTS);

  const afterExpiry = consumeMemoryRateLimit(
    ipKey,
    LOGIN_MAX_ATTEMPTS,
    windowMs,
    now + windowMs + 1
  );
  assert.equal(afterExpiry.allowed, true);
  assert.equal(afterExpiry.count, 1);

  consumeMemoryRateLimit(targetKey, RESET_MAX_ATTEMPTS, windowMs, now);
  clearMemoryAttempts(ipKey);
  clearMemoryAttempts(targetKey);
  assert.equal(
    consumeMemoryRateLimit(ipKey, LOGIN_MAX_ATTEMPTS, windowMs, now).count,
    1
  );
  assert.equal(
    consumeMemoryRateLimit(targetKey, RESET_MAX_ATTEMPTS, windowMs, now).count,
    1
  );
});

test("auth_rate_limits migration enforces RLS, least privilege, safe search_path, and cleanup", () => {
  const sql = fs.readFileSync(
    "supabase/migrations/20261225000001_auth_rate_limits.sql",
    "utf8"
  );
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.auth_rate_limits/i);
  assert.match(
    sql,
    /ALTER TABLE public\.auth_rate_limits ENABLE ROW LEVEL SECURITY/i
  );
  assert.equal(/CREATE POLICY/i.test(sql), false);
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.auth_rate_limits FROM PUBLIC, anon, authenticated/i
  );
  assert.match(
    sql,
    /REVOKE ALL ON FUNCTION public\.consume_auth_rate_limit\(TEXT, INTEGER, INTEGER\) FROM PUBLIC, anon, authenticated/i
  );
  assert.match(
    sql,
    /GRANT EXECUTE ON FUNCTION public\.consume_auth_rate_limit\(TEXT, INTEGER, INTEGER\) TO service_role/i
  );
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.match(sql, /cleanup_expired_auth_rate_limits/i);
});
