import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDisplayDate, formatINR, getTodayIST } from "@/lib/utils/format";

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
    .select("gym_name, auto_reminders_enabled")
    .eq("id", 1)
    .single();

  if (!settings?.auto_reminders_enabled) {
    return NextResponse.json({
      skipped: true,
      reason: "Automated reminders are disabled in Gym Settings.",
    });
  }

  const [{ data: financials }, { data: members }, { data: todayReminders }] =
    await Promise.all([
      admin.from("membership_financials").select("*"),
      admin
        .from("members")
        .select("id, full_name, phone")
        .eq("is_archived", false),
      admin
        .from("reminders")
        .select("member_id, membership_id, reminder_type")
        .gte("sent_at", `${todayIST}T00:00:00+05:30`),
    ]);

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const alreadySent = new Set(
    (todayReminders ?? []).map(
      (r) => `${r.member_id}:${r.membership_id}:${r.reminder_type}`
    )
  );

  const toQueue: Array<{
    member_id: string;
    membership_id: string;
    reminder_type: string;
    channel: "whatsapp_api";
    message_body: string;
    delivery_status: "queued";
  }> = [];

  for (const row of financials ?? []) {
    const member = memberMap.get(row.member_id);
    if (!member) continue;

    if (row.membership_status === "expiring_soon" && row.days_remaining <= 7) {
      const rType = row.days_remaining <= 1 ? "expiry_tomorrow" : "expiry_7d";
      const key = `${member.id}:${row.id}:${rType}`;
      if (!alreadySent.has(key)) {
        toQueue.push({
          member_id: member.id,
          membership_id: row.id,
          reminder_type: rType,
          channel: "whatsapp_api",
          message_body: `Hi ${member.full_name}, your ${row.plan_name_snapshot} membership at ${settings.gym_name} expires on ${formatDisplayDate(row.end_date)}.`,
          delivery_status: "queued",
        });
      }
    }

    if (Number(row.outstanding_amount) > 0 && row.payment_status === "overdue") {
      const key = `${member.id}:${row.id}:payment_due`;
      if (!alreadySent.has(key)) {
        toQueue.push({
          member_id: member.id,
          membership_id: row.id,
          reminder_type: "payment_due",
          channel: "whatsapp_api",
          message_body: `Hi ${member.full_name}, reminder from ${settings.gym_name}: pending balance of ${formatINR(row.outstanding_amount)}.`,
          delivery_status: "queued",
        });
      }
    }
  }

  if (toQueue.length > 0) {
    await admin.from("reminders").insert(toQueue);
  }

  return NextResponse.json({
    queued: toQueue.length,
    note: "Reminders queued. Configure WhatsApp Business Cloud API credentials to dispatch automatically.",
  });
}
