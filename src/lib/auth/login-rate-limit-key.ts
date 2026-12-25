export const GENERIC_LOGIN_ERROR = "Invalid login credentials.";
export const GENERIC_RESET_SUCCESS =
  "If an account exists for this email, a password reset link has been sent.";

/**
 * Resolves a stable rate-limit target key so different identifiers belonging to
 * the same staff account (name, username, phone, email) share one target bucket.
 */
export function resolveLoginRateLimitTarget(params: {
  selectedTab: "owner" | "trainer";
  resolvedProfileId?: string | null;
  rawIdentifier?: string;
}): string {
  if (params.resolvedProfileId) {
    return `staff:${params.resolvedProfileId}`;
  }

  if (params.selectedTab === "owner") {
    return "owner";
  }

  const normalized = (params.rawIdentifier ?? "").trim().toLowerCase();
  return normalized ? `unknown:${normalized}` : "unknown";
}
