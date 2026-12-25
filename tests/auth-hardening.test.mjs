import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  GENERIC_LOGIN_ERROR,
  GENERIC_RESET_SUCCESS,
  resolveLoginRateLimitTarget,
} from "../src/lib/auth/login-rate-limit-key.ts";
import { hashRateLimitKey } from "../src/lib/security/rate-limit-core.ts";

const ROOT = process.cwd();

test("different Trainer identifiers for the same resolved profile produce the identical rate-limit target", () => {
  const profileId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
  const identifiers = [
    "John Trainer",
    "john.trainer",
    "9876543210",
    "john@mcfittrichy.in",
  ];

  const resolvedTargets = identifiers.map((rawIdentifier) =>
    resolveLoginRateLimitTarget({
      selectedTab: "trainer",
      resolvedProfileId: profileId,
      rawIdentifier,
    })
  );

  for (const target of resolvedTargets) {
    assert.equal(target, `staff:${profileId}`);
    assert.equal(
      hashRateLimitKey(`login:target:${target}`),
      hashRateLimitKey(`login:target:staff:${profileId}`)
    );
  }
});

test("unknown identifiers resolve safely without colliding with staff profile keys", () => {
  const unknownName = resolveLoginRateLimitTarget({
    selectedTab: "trainer",
    resolvedProfileId: null,
    rawIdentifier: "  Unknown.User  ",
  });
  const emptyTrainer = resolveLoginRateLimitTarget({
    selectedTab: "trainer",
    resolvedProfileId: null,
    rawIdentifier: "   ",
  });
  const unknownOwner = resolveLoginRateLimitTarget({
    selectedTab: "owner",
    resolvedProfileId: null,
  });

  assert.equal(unknownName, "unknown:unknown.user");
  assert.equal(emptyTrainer, "unknown");
  assert.equal(unknownOwner, "owner");
});

test("loginAction and forgotPasswordAction use consistent non-enumerating responses", () => {
  const authActions = fs.readFileSync(
    path.join(ROOT, "src/lib/auth/actions.ts"),
    "utf8"
  );

  assert.equal(GENERIC_LOGIN_ERROR, "Invalid login credentials.");
  assert.equal(
    GENERIC_RESET_SUCCESS,
    "If an account exists for this email, a password reset link has been sent."
  );

  assert.match(authActions, /return \{\s*error:\s*GENERIC_LOGIN_ERROR,?\s*\};/);
  assert.match(authActions, /return \{\s*success:\s*GENERIC_RESET_SUCCESS,?\s*\};/);

  assert.doesNotMatch(authActions, /Your account has been deactivated/);
  assert.doesNotMatch(authActions, /This is an Owner account/);
  assert.doesNotMatch(authActions, /This is a Trainer account/);
  assert.doesNotMatch(authActions, /Multiple staff members share that name/);
  assert.doesNotMatch(authActions, /Owner account is not configured/);
  assert.doesNotMatch(authActions, /Could not send reset email/);
});

test("retryReceiptWhatsAppAction and markReceiptSharedAction validate billId as UUID", () => {
  const paymentActions = fs.readFileSync(
    path.join(ROOT, "src/lib/payments/actions.ts"),
    "utf8"
  );

  assert.match(paymentActions, /const billIdSchema = z\.string\(\)\.uuid\(\);/);
  const matches = paymentActions.match(/billIdSchema\.safeParse\(billId\)\.success/g);
  assert.equal(matches?.length, 2);
});
