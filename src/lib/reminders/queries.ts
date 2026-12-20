import { createClient } from "@/lib/supabase/server";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export interface ReminderCandidate {
  membership_id: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  end_date: string;
  days_remaining: number;
  outstanding_amount: number;
  category: "expiring" | "expired" | "payment_due";
  reminder_type:
    | "expiry_7d"
    | "expiry_3d"
    | "expiry_tomorrow"
    | "expired"
    | "payment_due";
  default_message: string;
}

export interface ReminderHistoryItem {
  id: string;
  member_name: string;
  member_phone: string;
  reminder_type: string;
  channel: "whatsapp_manual" | "whatsapp_api";
  message_body: string;
  delivery_status: string;
  sent_by_name: string;
  sent_at: string;
}

export interface RemindersPageData {
  candidates: ReminderCandidate[];
  history: ReminderHistoryItem[];
  autoRemindersEnabled: boolean;
}

export async function getRemindersPageData(): Promise<RemindersPageData> {
  const supabase = await createClient();

  const [{ data: members }, { data: financials }, { data: historyRows }, { data: settings }] =
    await Promise.all([
      supabase
        .from("members")
        .select("id, full_name, phone, is_archived")
        .eq("is_archived", false),
      supabase
        .from("membership_financials")
        .select("*")
        .order("end_date", { ascending: true }),
      supabase
        .from("reminders")
        .select(
          "id, reminder_type, channel, message_body, delivery_status, sent_at, member:members!reminders_member_id_fkey(full_name, phone), sender:profiles!reminders_sent_by_fkey(full_name)"
        )
        .order("sent_at", { ascending: false })
        .limit(100),
      supabase
        .from("gym_settings")
        .select("gym_name, auto_reminders_enabled")
        .eq("id", 1)
        .single(),
    ]);

  const gymName = settings?.gym_name ?? "MC FIT TRICHY";
  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const candidates: ReminderCandidate[] = [];

  for (const row of financials ?? []) {
    const member = memberMap.get(row.member_id);
    if (!member) continue;

    if (row.membership_status === "expiring_soon") {
      const rType =
        row.days_remaining <= 1
          ? "expiry_tomorrow"
          : row.days_remaining <= 3
            ? "expiry_3d"
            : "expiry_7d";

      candidates.push({
        membership_id: row.id,
        member_id: member.id,
        member_name: member.full_name,
        member_phone: member.phone,
        plan_name: row.plan_name_snapshot,
        end_date: row.end_date,
        days_remaining: row.days_remaining,
        outstanding_amount: Number(row.outstanding_amount),
        category: "expiring",
        reminder_type: rType,
        default_message: `Hi ${member.full_name}, reminder from ${gymName}: your ${row.plan_name_snapshot} membership expires on ${formatDisplayDate(row.end_date)} (${row.days_remaining === 0 ? "today" : `in ${row.days_remaining} day(s)`}). Renew soon to keep your workouts uninterrupted!`,
      });
    } else if (row.membership_status === "expired") {
      candidates.push({
        membership_id: row.id,
        member_id: member.id,
        member_name: member.full_name,
        member_phone: member.phone,
        plan_name: row.plan_name_snapshot,
        end_date: row.end_date,
        days_remaining: row.days_remaining,
        outstanding_amount: Number(row.outstanding_amount),
        category: "expired",
        reminder_type: "expired",
        default_message: `Hi ${member.full_name}, your ${row.plan_name_snapshot} membership at ${gymName} expired on ${formatDisplayDate(row.end_date)}. Visit the front desk or reply here to renew!`,
      });
    }

    if (Number(row.outstanding_amount) > 0) {
      candidates.push({
        membership_id: row.id,
        member_id: member.id,
        member_name: member.full_name,
        member_phone: member.phone,
        plan_name: row.plan_name_snapshot,
        end_date: row.end_date,
        days_remaining: row.days_remaining,
        outstanding_amount: Number(row.outstanding_amount),
        category: "payment_due",
        reminder_type: "payment_due",
        default_message: `Hi ${member.full_name}, gentle reminder from ${gymName}: you have a pending balance of ${formatINR(row.outstanding_amount)} for your ${row.plan_name_snapshot} plan. Thank you!`,
      });
    }
  }

  const history: ReminderHistoryItem[] = (historyRows ?? []).map((h) => {
    const memberObj = Array.isArray(h.member) ? h.member[0] : h.member;
    const senderObj = Array.isArray(h.sender) ? h.sender[0] : h.sender;
    return {
      id: h.id,
      member_name: memberObj?.full_name ?? "Member",
      member_phone: memberObj?.phone ?? "",
      reminder_type: h.reminder_type,
      channel: h.channel as "whatsapp_manual" | "whatsapp_api",
      message_body: h.message_body,
      delivery_status: h.delivery_status,
      sent_by_name:
        h.channel === "whatsapp_api"
          ? "Scheduled Automation"
          : (senderObj?.full_name ?? "Staff"),
      sent_at: h.sent_at,
    };
  });

  return {
    candidates,
    history,
    autoRemindersEnabled: settings?.auto_reminders_enabled ?? false,
  };
}
