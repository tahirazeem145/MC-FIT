import test from "node:test";
import assert from "node:assert/strict";
import { z } from "../src/lib/security/zod-config.ts";

test("zod-config enables jitless mode globally and preserves object validation", () => {
  assert.equal(z.config().jitless, true);

  const schema = z.object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters"),
    phone: z.string().regex(/^[6-9]\d{9}$/, "Invalid phone"),
  });

  const valid = schema.safeParse({
    full_name: "  Azeem  ",
    phone: "9025029257",
  });
  assert.equal(valid.success, true);
  assert.equal(valid.data.full_name, "Azeem");

  const invalid = schema.safeParse({
    full_name: "A",
    phone: "123",
  });
  assert.equal(invalid.success, false);
  assert.equal(
    invalid.error.issues[0]?.message,
    "Full name must be at least 2 characters"
  );
});
