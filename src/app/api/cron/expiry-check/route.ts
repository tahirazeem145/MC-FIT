import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDisplayDate, getTodayIST } from "@/lib/utils/format";
import {
  checkWhatsAppTemplateApproved,
  isWhatsAppCloudConfigured,
} from "@/lib/whatsapp/cloud-api";
import { dispatchExpiryReminderWhatsApp } from "@/lib/whatsapp/expiry-dispatch";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const expected = process.env.CRON_SECRET;

  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const todayIST = getTodayIST();

  const { data: settings } = await admin
    .from("gym_settings")
    .select(
      "gym_name, auto_reminders_enabled, remind_7d_enabled, remind_3d_enabled, remind_1d_enabled"
    )
    .eq("id", 1)
    .single();

  if (!settings?.auto_reminders_enabled) {
    return NextResponse.json({
      dateIST: todayIST,
      skipped: true,
      reason: "Automated expiry reminders are disabled in Gym Settings.",
    });
  }

  const remind7d = settings.remind_7d_enabled ?? true;
  const remind3d = settings.remind_3d_enabled ?? true;
  const remind1d = settings.remind_1d_enabled ?? false; // OFF by default

  const [{ data: financials }, { data: members }, { data: existingReminders }] =
    await Promise.all([
      admin.from("membership_financials").select("*"),
      admin
        .from("members")
        .select("id, full_name, phone, whatsapp_marketing_consent")
        .eq("is_archived", false),
      admin
        .from("reminders")
        .select("membership_id, reminder_type, reminder_date, delivery_status"),
    ]);

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));

  // Track latest end_date per member to detect already-renewed memberships
  const latestEndByMember = new Map<string, string>();
  for (const row of financials ?? []) {
    const prev = latestEndByMember.get(row.member_id);
    if (!prev || row.end_date > prev) {
      latestEndByMember.set(row.member_id, row.end_date);
    }
  }

  // Prevent duplicates: skip if same (membership_id, reminder_type) was already sent/queued/cancelled
  const alreadyHandled = new Set(
    (existingReminders ?? [])
      .filter((r) =>
        ["sent", "delivered", "read", "queued", "prepared", "sent_manually", "cancelled"].includes(
          r.delivery_status
        ) || r.reminder_date === todayIST
      )
      .map((r) => `${r.membership_id}:${r.reminder_type}`)
  );

  const toInsert: Array<{
    member_id: string;
    membership_id: string;
    reminder_type: "expiry_7d" | "expiry_3d" | "expiry_tomorrow";
    channel: "whatsapp_api";
    message_body: string;
    delivery_status: "queued";
    reminder_date: string;
  }> = [];

  for (const row of financials ?? []) {
    const member = memberMap.get(row.member_id);
    if (!member || member.whatsapp_marketing_consent === false) continue;

    // Skip if member already has a newer/renewed membership
    const memberLatestEnd = latestEndByMember.get(row.member_id);
    if (memberLatestEnd && memberLatestEnd > row.end_date) continue;

    if (!["active", "expiring_soon"].includes(row.membership_status)) continue;

    let rType: "expiry_7d" | "expiry_3d" | "expiry_tomorrow" | null = null;
    if (row.days_remaining === 7 && remind7d) {
      rType = "expiry_7d";
    } else if (row.days_remaining === 3 && remind3d) {
      rType = "expiry_3d";
    } else if (row.days_remaining === 1 && remind1d) {
      rType = "expiry_tomorrow";
    }

    if (!rType) continue;

    const key = `${row.id}:${rType}`;
    if (alreadyHandled.has(key)) continue;
    alreadyHandled.add(key);

    const messageBody = `Hi ${member.full_name}, reminder from ${settings.gym_name}: your ${row.plan_name_snapshot} membership expires in ${row.days_remaining} day(s) on ${formatDisplayDate(row.end_date)}. Renew soon to continue your training!`;

    toInsert.push({
      member_id: member.id,
      membership_id: row.id,
      reminder_type: rType,
      channel: "whatsapp_api",
      message_body: messageBody,
      delivery_status: "queued",
      reminder_date: todayIST,
    });
  }

  let insertedIds: string[] = [];
  if (toInsert.length > 0) {
    const { data: inserted, error } = await admin
      .from("reminders")
      .insert(toInsert)
      .select("id");

    if (error) {
      return NextResponse.json(
        { error: "Failed to record daily expiry reminders." },
        { status: 500 }
      );
    }
    insertedIds = (inserted ?? []).map((r) => r.id);
  }

  const dynamicTemplate = process.env.WHATSAPP_EXPIRY_TEMPLATE_NAME?.trim() || null;
  const fixed7dTemplate =
    process.env.WHATSAPP_EXPIRY_7D_TEMPLATE_NAME?.trim() || null;

  const approvalCache = new Map<
    string,
    { approved: boolean; reason?: string }
  >();

  async function getTemplateApproval(name: string | null) {
    if (!name) {
      return {
        approved: false,
        reason: "WHATSAPP_EXPIRY_TEMPLATE_NAME is not configured.",
      };
    }
    if (!isWhatsAppCloudConfigured()) {
      return {
        approved: false,
        reason: "WhatsApp Cloud API credentials are not configured.",
      };
    }
    const cached = approvalCache.get(name);
    if (cached) return cached;
    const result = await checkWhatsAppTemplateApproved(name);
    approvalCache.set(name, result);
    return result;
  }

  const primaryTemplateToCheck =
    dynamicTemplate && dynamicTemplate !== "membership_expiry_7d"
      ? dynamicTemplate
      : (dynamicTemplate ?? fixed7dTemplate);
  const primaryApproval = await getTemplateApproval(primaryTemplateToCheck);

  let sentCount = 0;
  let queuedCount = 0;
  let failedCount = 0;

  for (const reminderId of insertedIds) {
    const res = await dispatchExpiryReminderWhatsApp({
      reminderId,
    });
    if (res.status === "sent") sentCount += 1;
    else if (res.status === "queued") queuedCount += 1;
    else if (res.status === "failed") failedCount += 1;
  }

  return NextResponse.json({
    dateIST: todayIST,
    settings: { remind7d, remind3d, remind1d },
    templateApproved: primaryApproval.approved,
    templateNotice: primaryApproval.reason ?? null,
    created: insertedIds.length,
    sentCount,
    queuedCount,
    failedCount,
  });
}
