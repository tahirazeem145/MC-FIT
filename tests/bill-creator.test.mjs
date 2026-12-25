import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  matchesBillCreatorFilter,
  resolveBillCreatorDisplay,
} from "../src/lib/payments/bill-creator.ts";

const ROOT = process.cwd();

test("Owner-generated bill displays Owner", () => {
  const res = resolveBillCreatorDisplay({
    created_by: "11111111-1111-1111-1111-111111111111",
    created_by_role: "owner",
    created_by_name: "MC Fit Owner",
  });

  assert.equal(res.category, "owner");
  assert.equal(res.label, "Owner");
  assert.equal(res.roleLabel, "Owner");
  assert.equal(res.creatorName, "MC Fit Owner");
});

test("Trainer-generated bill displays Trainer and actual Trainer name", () => {
  const res = resolveBillCreatorDisplay({
    created_by: "22222222-2222-2222-2222-222222222222",
    created_by_role: "trainer",
    created_by_name: "Kumar",
  });

  assert.equal(res.category, "trainer");
  assert.equal(res.label, "Trainer · Kumar");
  assert.equal(res.roleLabel, "Trainer");
  assert.equal(res.creatorName, "Kumar");
});

test("Historical bill without creator fields displays Legacy without fabricating data", () => {
  const res = resolveBillCreatorDisplay({
    created_by: null,
    created_by_role: null,
    created_by_name: null,
    snapshot: { collected_by: "Someone Old" },
  });

  assert.equal(res.category, "legacy");
  assert.equal(res.label, "Legacy");
  assert.equal(res.roleLabel, "Legacy / Not recorded");
  assert.equal(res.creatorName, null);
});

test("Creator filter matches Owner, Trainer, Legacy, and All Bills accurately", () => {
  const ownerBill = { created_by_role: "owner", created_by_name: "Owner" };
  const trainerBill = { created_by_role: "trainer", created_by_name: "Sanjay" };
  const legacyBill = { created_by_role: null, created_by_name: null };

  assert.equal(matchesBillCreatorFilter(ownerBill, "all"), true);
  assert.equal(matchesBillCreatorFilter(ownerBill, "owner"), true);
  assert.equal(matchesBillCreatorFilter(ownerBill, "trainer"), false);
  assert.equal(matchesBillCreatorFilter(trainerBill, "trainer"), true);
  assert.equal(matchesBillCreatorFilter(trainerBill, "legacy"), false);
  assert.equal(matchesBillCreatorFilter(legacyBill, "legacy"), true);
});

test("Migration enforces server-derived auth.uid() creator and immutability trigger", () => {
  const sql = fs.readFileSync(
    path.join(ROOT, "supabase/migrations/20261225000002_bill_creator_tracking.sql"),
    "utf8"
  );

  assert.match(sql, /CREATE TRIGGER trg_bills_immutable_creator/);
  assert.match(sql, /v_collector_id UUID := \(SELECT auth\.uid\(\)\);/);
  assert.match(sql, /SELECT full_name, role INTO v_collector_name, v_collector_role/);
  assert.match(sql, /'created_by_role', v_collector_role/);
  assert.match(sql, /'created_by_name', v_collector_name/);
  assert.doesNotMatch(sql, /p_created_by/);
});
