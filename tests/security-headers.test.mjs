import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCspHeader,
  generateCspNonce,
  getSecurityHeaders,
  isVercelProduction,
} from "../src/lib/security/headers.ts";

test("generateCspNonce creates unique cryptographic base64 nonces per call", () => {
  const nonces = new Set(Array.from({ length: 50 }, () => generateCspNonce()));
  assert.equal(nonces.size, 50);
  for (const n of nonces) {
    assert.ok(n.length >= 20);
  }
});

test("buildCspHeader includes strict directives and excludes unsafe-inline/unsafe-eval from production script-src", () => {
  const csp = buildCspHeader({
    nonce: "test-nonce-123",
    isDev: false,
    isProdDeployment: true,
  });

  assert.match(csp, /default-src 'self'/);
  assert.match(
    csp,
    /script-src 'self' 'nonce-test-nonce-123' 'strict-dynamic'/
  );
  assert.equal(csp.includes("'unsafe-eval'"), false);
  const scriptSrcDirective = csp
    .split("; ")
    .find((d) => d.startsWith("script-src "));
  assert.equal(scriptSrcDirective?.includes("'unsafe-inline'"), false);
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.match(csp, /img-src 'self' data: blob: https:\/\/\*\.supabase\.co/);
  assert.match(csp, /font-src 'self'/);
  assert.match(
    csp,
    /connect-src 'self' https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co/
  );
  assert.match(csp, /frame-src 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /form-action 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /upgrade-insecure-requests/);
});

test("buildCspHeader omits upgrade-insecure-requests in local dev/local start and adds unsafe-eval only in dev", () => {
  const localProdStart = buildCspHeader({
    nonce: "n1",
    isDev: false,
    isProdDeployment: false,
  });
  assert.equal(localProdStart.includes("upgrade-insecure-requests"), false);
  assert.equal(localProdStart.includes("'unsafe-eval'"), false);

  const localDev = buildCspHeader({
    nonce: "n2",
    isDev: true,
    isProdDeployment: false,
  });
  assert.equal(localDev.includes("upgrade-insecure-requests"), false);
  assert.match(localDev, /script-src 'self' 'nonce-n2' 'strict-dynamic' 'unsafe-eval'/);
});

test("getSecurityHeaders enables HSTS only when VERCEL_ENV=production without preload and preserves existing headers", () => {
  const localStartHeaders = getSecurityHeaders({ NODE_ENV: "production" });
  const localMap = new Map(localStartHeaders.map((h) => [h.key, h.value]));

  assert.equal(isVercelProduction({ NODE_ENV: "production" }), false);
  assert.equal(localMap.has("Strict-Transport-Security"), false);
  assert.equal(localMap.get("X-Content-Type-Options"), "nosniff");
  assert.equal(localMap.get("X-Frame-Options"), "DENY");
  assert.equal(
    localMap.get("Referrer-Policy"),
    "strict-origin-when-cross-origin"
  );
  assert.equal(
    localMap.get("Permissions-Policy"),
    "camera=(), microphone=(), geolocation=()"
  );

  const vercelProdHeaders = getSecurityHeaders({
    NODE_ENV: "production",
    VERCEL_ENV: "production",
  });
  const prodMap = new Map(vercelProdHeaders.map((h) => [h.key, h.value]));
  assert.equal(
    prodMap.get("Strict-Transport-Security"),
    "max-age=31536000; includeSubDomains"
  );
  assert.equal(
    prodMap.get("Strict-Transport-Security")?.includes("preload"),
    false
  );
});
