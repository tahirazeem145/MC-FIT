import { requireOwner } from "@/lib/auth/get-current-user";
import { createClient } from "@/lib/supabase/server";

export interface PlanStatItem {
  planName: string;
  count: number;
  revenue: number;
}

export interface ReportTransactionItem {
  id: string;
  billNumber: string;
  date: string;
  memberName: string;
  planName: string;
  method: "cash" | "upi";
  amount: number;
  collectedBy: string;
}

export interface OwnerReportsData {
  fromDate: string;
  toDate: string;
  summary: {
    totalCollection: number;
    cashCollection: number;
    upiCollection: number;
    adjustmentsTotal: number;
    newRegistrations: number;
    renewals: number;
    activeMemberships: number;
    expiredMemberships: number;
    outstandingAmount: number;
    outstandingCount: number;
  };
  planStats: PlanStatItem[];
  transactions: ReportTransactionItem[];
}

export async function getOwnerReportsData({
  fromDate,
  toDate,
}: {
  fromDate: string;
  toDate: string;
}): Promise<OwnerReportsData> {
  await requireOwner();
  const supabase = await createClient();

  const [
    { data: payments },
    { data: adjustments },
    { data: newMembers },
    { data: membershipsInRange },
    { data: allFinancials },
  ] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, amount, payment_method, payment_date, collector:profiles!payments_collected_by_fkey(full_name), member:members!payments_member_id_fkey(full_name), membership:memberships!payments_membership_id_fkey(plan_name_snapshot), bill:bills(bill_number)"
      )
      .gte("payment_date", fromDate)
      .lte("payment_date", toDate)
      .order("payment_date", { ascending: false }),
    supabase
      .from("payment_adjustments")
      .select("amount, created_at")
      .gte("created_at", `${fromDate}T00:00:00+05:30`)
      .lte("created_at", `${toDate}T23:59:59+05:30`),
    supabase
      .from("members")
      .select("id")
      .eq("is_archived", false)
      .gte("joining_date", fromDate)
      .lte("joining_date", toDate),
    supabase
      .from("memberships")
      .select("id, renewed_from_id, plan_name_snapshot, fee_amount, created_at")
      .gte("created_at", `${fromDate}T00:00:00+05:30`)
      .lte("created_at", `${toDate}T23:59:59+05:30`),
    supabase
      .from("membership_financials")
      .select("membership_status, outstanding_amount"),
  ]);

  let cashCollection = 0;
  let upiCollection = 0;

  const transactions: ReportTransactionItem[] = (payments ?? []).map((p) => {
    const amt = Number(p.amount);
    if (p.payment_method === "cash") cashCollection += amt;
    else upiCollection += amt;

    const billArr = Array.isArray(p.bill) ? p.bill : p.bill ? [p.bill] : [];
    const memberObj = Array.isArray(p.member) ? p.member[0] : p.member;
    const collectorObj = Array.isArray(p.collector)
      ? p.collector[0]
      : p.collector;
    const membershipObj = Array.isArray(p.membership)
      ? p.membership[0]
      : p.membership;

    return {
      id: p.id,
      billNumber: billArr[0]?.bill_number ?? "—",
      date: p.payment_date,
      memberName: memberObj?.full_name ?? "Member",
      planName: membershipObj?.plan_name_snapshot ?? "Membership",
      method: p.payment_method as "cash" | "upi",
      amount: amt,
      collectedBy: collectorObj?.full_name ?? "Staff",
    };
  });

  const adjustmentsTotal = (adjustments ?? []).reduce(
    (sum, a) => sum + Number(a.amount),
    0
  );
  const totalCollection = Math.max(
    cashCollection + upiCollection + adjustmentsTotal,
    0
  );

  const msRows = membershipsInRange ?? [];
  const renewals = msRows.filter((m) => Boolean(m.renewed_from_id)).length;

  const planMap = new Map<string, PlanStatItem>();
  for (const m of msRows) {
    const existing = planMap.get(m.plan_name_snapshot) ?? {
      planName: m.plan_name_snapshot,
      count: 0,
      revenue: 0,
    };
    existing.count += 1;
    existing.revenue += Number(m.fee_amount);
    planMap.set(m.plan_name_snapshot, existing);
  }

  let activeMemberships = 0;
  let expiredMemberships = 0;
  let outstandingAmount = 0;
  let outstandingCount = 0;

  for (const f of allFinancials ?? []) {
    if (
      f.membership_status === "active" ||
      f.membership_status === "expiring_soon"
    ) {
      activeMemberships += 1;
    } else if (f.membership_status === "expired") {
      expiredMemberships += 1;
    }
    const bal = Number(f.outstanding_amount);
    if (bal > 0) {
      outstandingAmount += bal;
      outstandingCount += 1;
    }
  }

  return {
    fromDate,
    toDate,
    summary: {
      totalCollection,
      cashCollection,
      upiCollection,
      adjustmentsTotal,
      newRegistrations: (newMembers ?? []).length,
      renewals,
      activeMemberships,
      expiredMemberships,
      outstandingAmount,
      outstandingCount,
    },
    planStats: Array.from(planMap.values()).sort((a, b) => b.count - a.count),
    transactions,
  };
}
