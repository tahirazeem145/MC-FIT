import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("storage.ts sets SIGNED_URL_TTL_SECONDS to 24 hours (86400s), validates UUID, and supports includeSignedUrl=false", () => {
  const src = fs.readFileSync("src/lib/receipts/storage.ts", "utf8");
  assert.match(src, /SIGNED_URL_TTL_SECONDS\s*=\s*60\s*\*\s*60\s*\*\s*24/);
  assert.equal(60 * 60 * 24, 86400);
  assert.match(src, /z\.string\(\)\.uuid\(\)/);
  assert.match(src, /includeSignedUrl\s*\?\?\s*true/);
  assert.match(src, /if\s*\(!includeSignedUrl\)/);
});

test("collectPaymentAction and registerCompleteMemberAction pass includeSignedUrl: false", () => {
  const paymentsActions = fs.readFileSync("src/lib/payments/actions.ts", "utf8");
  const membersActions = fs.readFileSync("src/lib/members/actions.ts", "utf8");

  assert.match(
    paymentsActions,
    /ensureReceiptPdfStored\(result\.bill_id,\s*\{\s*includeSignedUrl:\s*false\s*\}\)/
  );
  assert.match(
    membersActions,
    /ensureReceiptPdfStored\(result\.bill_id,\s*\{\s*includeSignedUrl:\s*false\s*\}\)/
  );
});

test("share API sets Cache-Control: private, no-store and UI message says valid 24 hours", () => {
  const shareRoute = fs.readFileSync(
    "src/app/api/receipts/[billId]/share/route.ts",
    "utf8"
  );
  const receiptUi = fs.readFileSync(
    "src/components/receipts/receipt-view-client.tsx",
    "utf8"
  );

  assert.match(shareRoute, /"Cache-Control":\s*"private, no-store"/);
  assert.match(receiptUi, /valid 24 hours/);
  assert.equal(receiptUi.includes("valid 30 days"), false);
});
