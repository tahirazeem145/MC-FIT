import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDisplayDate, getTodayIST } from "@/lib/utils/format";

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
      reason: "Automated expiry detection is disabled in Gym Settings.",
    });
  }

  const [{ data: financials }, { data: members }, { data: todayReminders }] =
    await Promise.all([
      admin.from("membership_financials").select("*"),
      admin
        .from("members")
        .select("id, full_name, phone, whatsapp_marketing_consent")
        .eq("is_archived", false),
      admin
        .from("reminders")
        .select("membership_id, reminder_type")
        .eq("reminder_date", todayIST),
    ]);

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const alreadyExists = new Set(
    (todayReminders ?? []).map(
      (r) => `${r.membership_id}:${r.reminder_type}`
    )
  );

  const toInsert: Array<{
    member_id: string;
    membership_id: string;
    reminder_type: "expiry_3d" | "expiry_tomorrow" | "expired";
    channel: "whatsapp_manual";
    message_body: string;
    delivery_status: "pending" | "expired";
    reminder_date: string;
  }> = [];

  for (const row of financials ?? []) {
    const member = memberMap.get(row.member_id);
    if (!member || member.whatsapp_marketing_consent === false) continue;

    let rType: "expiry_3d" | "expiry_tomorrow" | "expired" | null = null;
    let status: "pending" | "expired" = "pending";
    let messageBody = "";

    if (row.membership_status === "expiring_soon") {
      if (row.days_remaining <= 1 && row.days_remaining >= 0) {
        rType = "expiry_tomorrow";
        messageBody = `Hi ${member.full_name}, reminder from ${settings.gym_name}: your ${row.plan_name_snapshot} membership expires ${row.days_remaining === 0 ? "today" : "tomorrow"} (${formatDisplayDate(row.end_date)}). Renew now to continue your training!`;
      } else if (row.days_remaining <= 3 && row.days_remaining >= 2) {
        rType = "expiry_3d";
        messageBody = `Hi ${member.full_name}, reminder from ${settings.gym_name}: your ${row.plan_name_snapshot} membership expires in ${row.days_remaining} days (${formatDisplayDate(row.end_date)}). Please renew soon!`;
      }
    } else if (row.membership_status === "expired") {
      rType = "expired";
      status = "expired";
      messageBody = `Hi ${member.full_name}, your ${row.plan_name_snapshot} membership at ${settings.gym_name} expired on ${formatDisplayDate(row.end_date)}. Visit the front desk or reply to renew!`;
    }

    if (!rType) continue;

    const key = `${row.id}:${rType}`;
    if (!alreadyExists.has(key)) {
      alreadyExists.add(key);
      toInsert.push({
        member_id: member.id,
        membership_id: row.id,
        reminder_type: rType,
        channel: "whatsapp_manual",
        message_body: messageBody,
        delivery_status: status,
        reminder_date: todayIST,
      });
    }
  }

  if (toInsert.length > 0) {
    const { error } = await admin.from("reminders").insert(toInsert);
    if (error) {
      return NextResponse.json(
        { error: "Failed to record daily expiry reminders." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    dateIST: todayIST,
    created: toInsert.length,
    note: "Daily expiry reminders prepared for staff review and manual WhatsApp sending.",
  });
}
