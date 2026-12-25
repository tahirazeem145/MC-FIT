import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isVercelProduction } from "@/lib/security/headers";
import {
  AUTH_UNAVAILABLE_MESSAGE,
  clearMemoryAttempts,
  consumeMemoryRateLimit,
  evaluateRateLimitRpcResponses,
  extractClientIp,
  hashRateLimitKey,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
  LOGIN_WINDOW_SECONDS,
  RESET_MAX_ATTEMPTS,
  RESET_WINDOW_MS,
  RESET_WINDOW_SECONDS,
} from "@/lib/security/rate-limit-core";

async function getClientIpSafe(): Promise<string> {
  try {
    const headerList = await headers();
    return extractClientIp(headerList);
  } catch {
    return "unknown";
  }
}

function buildKeyHashes(
  scope: "login" | "reset",
  targetIdentifier: string,
  ip: string
) {
  const normalizedTarget = targetIdentifier.toLowerCase().trim() || "unknown";
  return {
    ipHash: hashRateLimitKey(`${scope}:ip:${ip}`),
    targetHash: hashRateLimitKey(`${scope}:target:${normalizedTarget}`),
  };
}

/**
 * Atomically consumes a rate-limit slot in both in-memory fast path and
 * Postgres `consume_auth_rate_limit` RPC.
 * Fails closed in production if the database RPC errors or returns invalid data.
 */
export async function consumeAuthRateLimit(params: {
  scope: "login" | "reset";
  targetIdentifier: string;
}): Promise<{ allowed: boolean; error?: string }> {
  const isProduction = isVercelProduction();
  const ip = await getClientIpSafe();
  const maxAttempts =
    params.scope === "login" ? LOGIN_MAX_ATTEMPTS : RESET_MAX_ATTEMPTS;
  const windowMs =
    params.scope === "login" ? LOGIN_WINDOW_MS : RESET_WINDOW_MS;
  const windowSeconds =
    params.scope === "login" ? LOGIN_WINDOW_SECONDS : RESET_WINDOW_SECONDS;

  const { ipHash, targetHash } = buildKeyHashes(
    params.scope,
    params.targetIdentifier,
    ip
  );

  // 1. Atomic in-memory fast path
  const memIp = consumeMemoryRateLimit(ipHash, maxAttempts, windowMs);
  const memTarget = consumeMemoryRateLimit(targetHash, maxAttempts, windowMs);
  if (!memIp.allowed || !memTarget.allowed) {
    const waitSec = Math.max(
      memIp.retryAfterSeconds,
      memTarget.retryAfterSeconds
    );
    const waitMin = Math.max(1, Math.ceil(waitSec / 60));
    return {
      allowed: false,
      error: `Too many attempts. Please wait ${waitMin} minute${waitMin === 1 ? "" : "s"} and try again.`,
    };
  }

  // 2. Atomic cross-instance enforcement via dedicated `auth_rate_limits` RPC
  try {
    const admin = createAdminClient();
    const [ipRpc, targetRpc] = await Promise.all([
      admin.rpc("consume_auth_rate_limit", {
        p_key_hash: ipHash,
        p_max_attempts: maxAttempts,
        p_window_seconds: windowSeconds,
      }),
      admin.rpc("consume_auth_rate_limit", {
        p_key_hash: targetHash,
        p_max_attempts: maxAttempts,
        p_window_seconds: windowSeconds,
      }),
    ]);

    const evaluated = evaluateRateLimitRpcResponses({
      ipRpc,
      targetRpc,
      isProduction,
    });

    if (!evaluated.allowed) {
      return { allowed: false, error: evaluated.error };
    }
  } catch {
    if (isProduction) {
      return { allowed: false, error: AUTH_UNAVAILABLE_MESSAGE };
    }
  }

  return { allowed: true };
}

/**
 * Resets both persistent DB counters and in-memory counters after successful auth.
 * Never call on failed attempts.
 */
export async function resetAuthRateLimit(params: {
  scope: "login" | "reset";
  targetIdentifier: string;
}): Promise<void> {
  const ip = await getClientIpSafe();
  const { ipHash, targetHash } = buildKeyHashes(
    params.scope,
    params.targetIdentifier,
    ip
  );

  clearMemoryAttempts(ipHash);
  clearMemoryAttempts(targetHash);

  try {
    const admin = createAdminClient();
    await Promise.all([
      admin.rpc("reset_auth_rate_limit", { p_key_hash: ipHash }),
      admin.rpc("reset_auth_rate_limit", { p_key_hash: targetHash }),
    ]);
  } catch {
    // Non-blocking cleanup
  }
}
