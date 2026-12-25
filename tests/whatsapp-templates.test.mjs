import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAnnouncementTemplatePayload,
  buildExpiryTemplatePayload,
  buildReceiptTemplatePayload,
  normalizeWhatsAppDigits,
  resolveExpiryTemplateConfig,
  selectEligibleExpiryReminders,
} from "../src/lib/whatsapp/templates.ts";

test("normalizeWhatsAppDigits prefixes 91 for 10-digit Indian numbers", () => {
  assert.equal(normalizeWhatsAppDigits("90250 29257"), "919025029257");
  assert.equal(normalizeWhatsAppDigits("+91 90250-29257"), "919025029257");
});

test("buildReceiptTemplatePayload maps DOCUMENT header and 3 body params in en", () => {
  const payload = buildReceiptTemplatePayload({
    to: "919025029257",
    templateName: "payment_receipt_pdf",
    mediaId: "media_123",
    filename: "MC-2026-001.pdf",
    memberName: "Azeem",
    amountPlain: "5,500",
    billNumber: "MC-2026-001",
  });

  assert.equal(payload.type, "template");
  assert.equal(payload.template.name, "payment_receipt_pdf");
  assert.deepEqual(payload.template.language, { code: "en" });
  assert.deepEqual(payload.template.components[0], {
    type: "header",
    parameters: [
      {
        type: "document",
        document: { id: "media_123", filename: "MC-2026-001.pdf" },
      },
    ],
  });
  assert.deepEqual(payload.template.components[1], {
    type: "body",
    parameters: [
      { type: "text", text: "Azeem" },
      { type: "text", text: "5,500" },
      { type: "text", text: "MC-2026-001" },
    ],
  });
});

test("resolveExpiryTemplateConfig never allows membership_expiry_7d for 3-day or 1-day reminders", () => {
  const allow7d = resolveExpiryTemplateConfig({
    daysRemaining: 7,
    dynamicTemplateName: "membership_expiry_7d",
  });
  assert.equal(allow7d.allowed, true);
  assert.equal(allow7d.mode, "fixed_7d_2var");
  assert.equal(allow7d.templateName, "membership_expiry_7d");

  const block3d = resolveExpiryTemplateConfig({
    daysRemaining: 3,
    dynamicTemplateName: "membership_expiry_7d",
  });
  assert.equal(block3d.allowed, false);
  assert.equal(block3d.mode, "blocked");
  assert.match(block3d.reason ?? "", /only supports 7-day reminders/);

  const block1d = resolveExpiryTemplateConfig({
    daysRemaining: 1,
    sevenDayTemplateName: "membership_expiry_7d",
  });
  assert.equal(block1d.allowed, false);
  assert.equal(block1d.mode, "blocked");
});

test("resolveExpiryTemplateConfig supports dynamic 3-var template for 7, 3, and 1 days", () => {
  for (const days of [7, 3, 1]) {
    const res = resolveExpiryTemplateConfig({
      daysRemaining: days,
      dynamicTemplateName: "membership_expiry_reminder",
    });
    assert.equal(res.allowed, true);
    assert.equal(res.mode, "dynamic_3var");
    assert.equal(res.templateName, "membership_expiry_reminder");
  }
});

test("buildExpiryTemplatePayload produces 2 vars for fixed_7d_2var and 3 vars for dynamic_3var", () => {
  const fixed7d = buildExpiryTemplatePayload({
    to: "919025029257",
    templateName: "membership_expiry_7d",
    mode: "fixed_7d_2var",
    memberName: "Azeem",
    daysRemaining: 7,
    endDateDisplay: "31 Dec 2026",
  });
  assert.deepEqual(fixed7d.template.language, { code: "en" });
  assert.deepEqual(fixed7d.template.components[0].parameters, [
    { type: "text", text: "Azeem" },
    { type: "text", text: "31 Dec 2026" },
  ]);

  const dynamic3d = buildExpiryTemplatePayload({
    to: "919025029257",
    templateName: "membership_expiry_reminder",
    mode: "dynamic_3var",
    memberName: "Azeem",
    daysRemaining: 3,
    endDateDisplay: "28 Dec 2026",
  });
  assert.deepEqual(dynamic3d.template.components[0].parameters, [
    { type: "text", text: "Azeem" },
    { type: "text", text: "3" },
    { type: "text", text: "28 Dec 2026" },
  ]);
});

test("selectEligibleExpiryReminders enforces 7d/3d/1d flags, duplicates, renewals, and consent", () => {
  const selected = selectEligibleExpiryReminders({
    remind7d: true,
    remind3d: true,
    remind1d: false,
    alreadyHandledKeys: new Set(["ms_already:expiry_7d"]),
    rows: [
      {
        membershipId: "ms_7d",
        memberId: "m1",
        memberName: "Seven Day",
        endDate: "2027-01-01",
        daysRemaining: 7,
        membershipStatus: "active",
        whatsappMarketingConsent: true,
        latestEndDateForMember: "2027-01-01",
      },
      {
        membershipId: "ms_3d",
        memberId: "m2",
        memberName: "Three Day",
        endDate: "2026-12-28",
        daysRemaining: 3,
        membershipStatus: "expiring_soon",
        whatsappMarketingConsent: true,
        latestEndDateForMember: "2026-12-28",
      },
      {
        membershipId: "ms_1d",
        memberId: "m3",
        memberName: "One Day Off",
        endDate: "2026-12-26",
        daysRemaining: 1,
        membershipStatus: "expiring_soon",
        whatsappMarketingConsent: true,
        latestEndDateForMember: "2026-12-26",
      },
      {
        membershipId: "ms_already",
        memberId: "m4",
        memberName: "Already Sent",
        endDate: "2027-01-01",
        daysRemaining: 7,
        membershipStatus: "active",
        whatsappMarketingConsent: true,
        latestEndDateForMember: "2027-01-01",
      },
      {
        membershipId: "ms_renewed",
        memberId: "m5",
        memberName: "Renewed",
        endDate: "2026-12-28",
        daysRemaining: 3,
        membershipStatus: "expiring_soon",
        whatsappMarketingConsent: true,
        latestEndDateForMember: "2027-03-28",
      },
      {
        membershipId: "ms_optout",
        memberId: "m6",
        memberName: "Opted Out",
        endDate: "2026-12-28",
        daysRemaining: 3,
        membershipStatus: "expiring_soon",
        whatsappMarketingConsent: false,
        latestEndDateForMember: "2026-12-28",
      },
    ],
  });

  assert.equal(selected.length, 2);
  assert.deepEqual(
    selected.map((s) => `${s.membershipId}:${s.reminderType}`),
    ["ms_7d:expiry_7d", "ms_3d:expiry_3d"]
  );
});

test("buildAnnouncementTemplatePayload maps gym_announcement to 2 body params (Title — Message)", () => {
  const textOnly = buildAnnouncementTemplatePayload({
    to: "919025029257",
    templateName: "gym_announcement",
    memberName: "Azeem",
    title: "Holiday Announcement",
    messageBody: "Gym will remain closed tomorrow.",
  });

  assert.equal(textOnly.template.name, "gym_announcement");
  assert.deepEqual(textOnly.template.language, { code: "en" });
  assert.equal(textOnly.template.components.length, 1);
  assert.deepEqual(textOnly.template.components[0], {
    type: "body",
    parameters: [
      { type: "text", text: "Azeem" },
      {
        type: "text",
        text: "Holiday Announcement — Gym will remain closed tomorrow.",
      },
    ],
  });
});
