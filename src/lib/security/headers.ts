import crypto from "node:crypto";

export function generateCspNonce(): string {
  return crypto.randomBytes(16).toString("base64");
}

export function isVercelProduction(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.VERCEL_ENV === "production";
}

export function buildCspHeader(params: {
  nonce: string;
  isDev: boolean;
  isProdDeployment: boolean;
}): string {
  const scriptSrc = params.isDev
    ? `script-src 'self' 'nonce-${params.nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `script-src 'self' 'nonce-${params.nonce}' 'strict-dynamic'`;

  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (params.isProdDeployment) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

export function getSecurityHeaders(
  env: Record<string, string | undefined> = process.env
): Array<{ key: string; value: string }> {
  const headers: Array<{ key: string; value: string }> = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];

  if (isVercelProduction(env)) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}
