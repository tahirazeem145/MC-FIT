import { createClient } from "@/lib/supabase/server";
import { USER_ROLES } from "@/lib/constants";
import type { Profile } from "@/types/database";

export interface PendingBalanceItem {
  membership_id: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  start_date: string;
  end_date: string;
  fee_amount: number;
  total_paid: number;
  outstanding_amount: number;
  payment_status: "paid" | "partially_paid" | "pending" | "overdue";
  payment_due_date: string | null;
}

export interface PaymentBillRow {
  payment_id: string;
  bill_id: string | null;
  bill_number: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  amount: number;
  payment_method: "cash" | "upi";
  transaction_ref: string | null;
  payment_date: string;
  collected_by_name: string;
  created_by: string | null;
  created_by_role: "owner" | "trainer" | null;
  created_by_name: string | null;
  receipt_shared_at: string | null;
  whatsapp_status: string | null;
  whatsapp_error: string | null;
}

export interface UpiSettingsInfo {
  gym_name: string;
  upi_id: string | null;
  upi_qr_url: string | null;
}

export interface PaymentsPageData {
  pendingBalances: PendingBalanceItem[];
  payments: PaymentBillRow[];
  upiSettings: UpiSettingsInfo;
}

export async function getPaymentsPageData(
  staff: Profile
): Promise<PaymentsPageData> {
  const supabase = await createClient();
  const isOwner = staff.role === USER_ROLES.OWNER;

  let paymentsQuery = supabase
    .from("payments")
    .select(
      "id, membership_id, member_id, amount, payment_method, transaction_ref, payment_date, created_at, collector:profiles!payments_collected_by_fkey(full_name), member:members!payments_member_id_fkey(full_name, phone), membership:memberships!payments_membership_id_fkey(plan_name_snapshot), bill:bills(id, bill_number, receipt_shared_at, created_by, created_by_role, created_by_name)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (!isOwner) {
    paymentsQuery = paymentsQuery.eq("collected_by", staff.id);
  }

  const [{ data: pendingRows }, { data: members }, { data: paymentRows }, { data: settings }, { data: waRows }] =
    await Promise.all([
      supabase
        .from("membership_financials")
        .select("*")
        .gt("outstanding_amount", 0)
        .order("start_date", { ascending: false }),
      supabase
        .from("members")
        .select("id, full_name, phone, is_archived")
        .eq("is_archived", false),
      paymentsQuery,
      supabase
        .from("gym_settings")
        .select("gym_name, upi_id, upi_qr_url")
        .eq("id", 1)
        .single(),
      supabase
        .from("whatsapp_messages")
        .select("payment_id, status, error_message")
        .eq("message_type", "payment_receipt"),
    ]);

  const waMap = new Map(
    (waRows ?? []).map((w) => [
      w.payment_id,
      { status: w.status as string, error: (w.error_message as string | null) ?? null },
    ])
  );

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));

  const pendingBalances: PendingBalanceItem[] = (pendingRows ?? [])
    .filter((row) => memberMap.has(row.member_id))
    .map((row) => {
      const m = memberMap.get(row.member_id)!;
      return {
        membership_id: row.id,
        member_id: row.member_id,
        member_name: m.full_name,
        member_phone: m.phone,
        plan_name: row.plan_name_snapshot,
        start_date: row.start_date,
        end_date: row.end_date,
        fee_amount: Number(row.fee_amount),
        total_paid: Number(row.total_paid),
        outstanding_amount: Number(row.outstanding_amount),
        payment_status: row.payment_status,
        payment_due_date: row.payment_due_date,
      };
    });

  const payments: PaymentBillRow[] = (paymentRows ?? []).map((p) => {
    const billArr = Array.isArray(p.bill) ? p.bill : p.bill ? [p.bill] : [];
    const memberObj = Array.isArray(p.member) ? p.member[0] : p.member;
    const collectorObj = Array.isArray(p.collector)
      ? p.collector[0]
      : p.collector;
    const membershipObj = Array.isArray(p.membership)
      ? p.membership[0]
      : p.membership;

    return {
      payment_id: p.id,
      bill_id: billArr[0]?.id ?? null,
      bill_number: billArr[0]?.bill_number ?? "—",
      member_id: p.member_id,
      member_name: memberObj?.full_name ?? "Member",
      member_phone: memberObj?.phone ?? "",
      plan_name: membershipObj?.plan_name_snapshot ?? "Membership",
      amount: Number(p.amount),
      payment_method: p.payment_method as "cash" | "upi",
      transaction_ref: p.transaction_ref,
      payment_date: p.payment_date,
      collected_by_name: collectorObj?.full_name ?? "Staff",
      created_by: (billArr[0]?.created_by as string | null) ?? null,
      created_by_role:
        (billArr[0]?.created_by_role as "owner" | "trainer" | null) ?? null,
      created_by_name: (billArr[0]?.created_by_name as string | null) ?? null,
      receipt_shared_at: billArr[0]?.receipt_shared_at ?? null,
      whatsapp_status: waMap.get(p.id)?.status ?? null,
      whatsapp_error: waMap.get(p.id)?.error ?? null,
    };
  });

  return {
    pendingBalances,
    payments,
    upiSettings: {
      gym_name: settings?.gym_name ?? "MC FIT TRICHY",
      upi_id: settings?.upi_id ?? null,
      upi_qr_url: settings?.upi_qr_url ?? null,
    },
  };
}
