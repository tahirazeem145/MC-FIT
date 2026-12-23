import { createClient } from "@/lib/supabase/server";
import { formatDisplayDate, formatINR, getTodayIST } from "@/lib/utils/format";

export type ReminderStatus =
  | "pending"
  | "prepared"
  | "sent_manually"
  | "expired";

export interface ReminderCandidate {
  reminder_id: string | null;
  membership_id: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  end_date: string;
  days_remaining: number;
  outstanding_amount: number;
  category: "expiring_3d" | "expiring_tomorrow" | "expiring_7d" | "expired" | "payment_due";
  reminder_type:
    | "expiry_7d"
    | "expiry_3d"
    | "expiry_tomorrow"
    | "expired"
    | "payment_due";
  status: ReminderStatus;
  default_message: string;
}

export interface ReceiptAwaitingShareItem {
  bill_id: string;
  bill_number: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  amount: number;
  payment_date: string;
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
  stats: {
    totalPending: number;
    expiring3Days: number;
    expiringTomorrow: number;
    expiredCount: number;
    receiptsAwaitingCount: number;
    sentManuallyCount: number;
  };
  candidates: ReminderCandidate[];
  receiptsAwaiting: ReceiptAwaitingShareItem[];
  history: ReminderHistoryItem[];
  autoRemindersEnabled: boolean;
}

export async function getRemindersPageData(): Promise<RemindersPageData> {
  const supabase = await createClient();
  const todayIST = getTodayIST();

  const [
    { data: members },
    { data: financials },
    { data: todayRows },
    { data: historyRows },
    { data: unsharedBills },
    { data: settings },
  ] = await Promise.all([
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
      .select("id, membership_id, reminder_type, delivery_status, message_body")
      .eq("reminder_date", todayIST),
    supabase
      .from("reminders")
      .select(
        "id, reminder_type, channel, message_body, delivery_status, sent_at, member:members!reminders_member_id_fkey(full_name, phone), sender:profiles!reminders_sent_by_fkey(full_name)"
      )
      .order("sent_at", { ascending: false })
      .limit(100),
    supabase
      .from("bills")
      .select(
        "id, bill_number, snapshot, issued_at, receipt_shared_at, payment:payments!bills_payment_id_fkey(member_id, amount, payment_date)"
      )
      .is("receipt_shared_at", null)
      .order("issued_at", { ascending: false })
      .limit(50),
    supabase
      .from("gym_settings")
      .select("gym_name, auto_reminders_enabled")
      .eq("id", 1)
      .single(),
  ]);

  const gymName = settings?.gym_name ?? "MC FIT TRICHY";
  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const todayMap = new Map(
    (todayRows ?? []).map((r) => [`${r.membership_id}:${r.reminder_type}`, r])
  );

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

      const category =
        row.days_remaining <= 1
          ? "expiring_tomorrow"
          : row.days_remaining <= 3
            ? "expiring_3d"
            : "expiring_7d";

      const existing = todayMap.get(`${row.id}:${rType}`);
      const status =
        (existing?.delivery_status as ReminderStatus | undefined) ?? "pending";

      candidates.push({
        reminder_id: existing?.id ?? null,
        membership_id: row.id,
        member_id: member.id,
        member_name: member.full_name,
        member_phone: member.phone,
        plan_name: row.plan_name_snapshot,
        end_date: row.end_date,
        days_remaining: row.days_remaining,
        outstanding_amount: Number(row.outstanding_amount),
        category,
        reminder_type: rType,
        status,
        default_message:
          existing?.message_body ??
          `Hi ${member.full_name}, reminder from ${gymName}: your ${row.plan_name_snapshot} membership expires on ${formatDisplayDate(row.end_date)} (${row.days_remaining === 0 ? "today" : `in ${row.days_remaining} day(s)`}). Renew soon to keep your workouts uninterrupted!`,
      });
    } else if (row.membership_status === "expired") {
      const existing = todayMap.get(`${row.id}:expired`);
      const status =
        (existing?.delivery_status as ReminderStatus | undefined) ?? "expired";

      candidates.push({
        reminder_id: existing?.id ?? null,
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
        status,
        default_message:
          existing?.message_body ??
          `Hi ${member.full_name}, your ${row.plan_name_snapshot} membership at ${gymName} expired on ${formatDisplayDate(row.end_date)}. Visit the front desk or reply here to renew!`,
      });
    }

    if (Number(row.outstanding_amount) > 0) {
      const existing = todayMap.get(`${row.id}:payment_due`);
      const status =
        (existing?.delivery_status as ReminderStatus | undefined) ?? "pending";

      candidates.push({
        reminder_id: existing?.id ?? null,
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
        status,
        default_message:
          existing?.message_body ??
          `Hi ${member.full_name}, gentle reminder from ${gymName}: you have a pending balance of ${formatINR(row.outstanding_amount)} for your ${row.plan_name_snapshot} plan. Thank you!`,
      });
    }
  }

  const receiptsAwaiting: ReceiptAwaitingShareItem[] = (unsharedBills ?? [])
    .map((b) => {
      const snap = (b.snapshot ?? {}) as {
        member_name?: string;
        member_phone?: string;
        plan_name?: string;
        current_payment?: number;
        payment_date?: string;
      };
      const payObj = Array.isArray(b.payment) ? b.payment[0] : b.payment;
      return {
        bill_id: b.id,
        bill_number: b.bill_number,
        member_id: payObj?.member_id ?? "",
        member_name: snap.member_name ?? "Member",
        member_phone: snap.member_phone ?? "",
        plan_name: snap.plan_name ?? "Membership",
        amount: Number(payObj?.amount ?? snap.current_payment ?? 0),
        payment_date:
          payObj?.payment_date ?? snap.payment_date ?? b.issued_at.slice(0, 10),
      };
    })
    .filter((r) => Boolean(r.member_phone));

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
          ? "Scheduled Check"
          : (senderObj?.full_name ?? "Staff"),
      sent_at: h.sent_at,
    };
  });

  const stats = {
    totalPending: candidates.filter(
      (c) => c.status === "pending" || c.status === "prepared" || c.status === "expired"
    ).length,
    expiring3Days: candidates.filter((c) => c.category === "expiring_3d").length,
    expiringTomorrow: candidates.filter(
      (c) => c.category === "expiring_tomorrow"
    ).length,
    expiredCount: candidates.filter((c) => c.category === "expired").length,
    receiptsAwaitingCount: receiptsAwaiting.length,
    sentManuallyCount: history.filter(
      (h) => h.delivery_status === "sent_manually"
    ).length,
  };

  return {
    stats,
    candidates,
    receiptsAwaiting,
    history,
    autoRemindersEnabled: settings?.auto_reminders_enabled ?? false,
  };
}
