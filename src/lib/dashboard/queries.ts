import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/lib/utils/format";
import { format, subMonths, startOfMonth } from "date-fns";

export interface ExpiryAlertItem {
  membershipId: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  planName: string;
  endDate: string;
  daysRemaining: number;
  membershipStatus: "active" | "expiring_soon" | "expired";
}

export interface RecentRegistrationItem {
  memberId: string;
  fullName: string;
  phone: string;
  joiningDate: string;
  planName: string | null;
  membershipStatus: string | null;
}

export interface RecentPaymentItem {
  paymentId: string;
  billNumber: string;
  memberId: string;
  memberName: string;
  amount: number;
  paymentMethod: "cash" | "upi";
  paymentDate: string;
  collectedByName: string;
}

export interface MonthlyCollectionPoint {
  monthKey: string;
  label: string;
  cash: number;
  upi: number;
  total: number;
}

export interface OwnerDashboardData {
  stats: {
    totalMembers: number;
    activeMembers: number;
    newMembersThisMonth: number;
    expiringMemberships: number;
    expiredMemberships: number;
    pendingPaymentsCount: number;
    totalOutstandingAmount: number;
    totalCollectionThisMonth: number;
  };
  expiryAlerts: ExpiryAlertItem[];
  recentRegistrations: RecentRegistrationItem[];
  recentPayments: RecentPaymentItem[];
  monthlyCollections: MonthlyCollectionPoint[];
  whatsappAutomation: {
    pendingReminders: number;
    expiring3Days: number;
    expiringTomorrow: number;
    expiredCount: number;
    receiptsAwaitingSharing: number;
    sentManuallyCount: number;
  };
}

export interface TrainerDashboardData {
  stats: {
    accessibleMembers: number;
    activeMembers: number;
    newRegistrationsThisMonth: number;
    expiringMemberships: number;
    expiredMemberships: number;
    pendingIndividualPaymentsCount: number;
  };
  expiryAlerts: ExpiryAlertItem[];
  recentRegistrations: RecentRegistrationItem[];
  myRecentPayments: RecentPaymentItem[];
}

function getLatestMembershipsByMember<
  T extends { member_id: string; end_date: string }
>(rows: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows) {
    const existing = map.get(row.member_id);
    if (!existing || row.end_date > existing.end_date) {
      map.set(row.member_id, row);
    }
  }
  return map;
}

export async function getOwnerDashboardData(): Promise<OwnerDashboardData> {
  const supabase = await createClient();
  const todayIST = getTodayIST();
  const monthStartIST = `${todayIST.slice(0, 7)}-01`;
  const twelveMonthsAgo = format(
    startOfMonth(subMonths(new Date(), 11)),
    "yyyy-MM-dd"
  );

  const [
    { data: members },
    { data: financials },
    { data: payments },
    { data: adjustments },
    { count: receiptsAwaitingCount },
    { count: sentManuallyCount },
  ] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, phone, joining_date, is_archived, created_at")
      .eq("is_archived", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("membership_financials")
      .select(
        "id, member_id, plan_name_snapshot, start_date, end_date, fee_amount, total_paid, outstanding_amount, days_remaining, membership_status, payment_status"
      ),
    supabase
      .from("payments")
      .select(
        "id, member_id, amount, payment_method, payment_date, created_at, collector:profiles!payments_collected_by_fkey(full_name), member:members!payments_member_id_fkey(full_name), bill:bills(bill_number)"
      )
      .gte("payment_date", twelveMonthsAgo)
      .order("created_at", { ascending: false }),
    supabase
      .from("payment_adjustments")
      .select("amount, created_at")
      .gte("created_at", `${monthStartIST}T00:00:00+05:30`),
    supabase
      .from("bills")
      .select("id", { count: "exact", head: true })
      .is("receipt_shared_at", null),
    supabase
      .from("reminders")
      .select("id", { count: "exact", head: true })
      .eq("delivery_status", "sent_manually"),
  ]);

  const activeMemberList = members ?? [];
  const memberMap = new Map(activeMemberList.map((m) => [m.id, m]));
  const financialRows = (financials ?? []).filter((f) =>
    memberMap.has(f.member_id)
  );

  const latestByMember = getLatestMembershipsByMember(financialRows);

  let activeCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;
  const expiryAlerts: ExpiryAlertItem[] = [];

  for (const [memberId, ms] of latestByMember.entries()) {
    const member = memberMap.get(memberId);
    if (!member) continue;

    if (ms.membership_status === "active") {
      activeCount += 1;
    } else if (ms.membership_status === "expiring_soon") {
      activeCount += 1;
      expiringCount += 1;
    } else if (ms.membership_status === "expired") {
      expiredCount += 1;
    }

    if (
      ms.membership_status === "expiring_soon" ||
      ms.membership_status === "expired"
    ) {
      expiryAlerts.push({
        membershipId: ms.id,
        memberId,
        memberName: member.full_name,
        memberPhone: member.phone,
        planName: ms.plan_name_snapshot,
        endDate: ms.end_date,
        daysRemaining: ms.days_remaining,
        membershipStatus: ms.membership_status,
      });
    }
  }

  expiryAlerts.sort((a, b) => a.daysRemaining - b.daysRemaining);

  const pendingRows = financialRows.filter(
    (f) => Number(f.outstanding_amount) > 0
  );
  const totalOutstandingAmount = pendingRows.reduce(
    (sum, f) => sum + Number(f.outstanding_amount),
    0
  );

  const newMembersThisMonth = activeMemberList.filter(
    (m) => m.joining_date >= monthStartIST
  ).length;

  const paymentRows = payments ?? [];
  const thisMonthPaymentsTotal = paymentRows
    .filter((p) => p.payment_date >= monthStartIST)
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const thisMonthAdjustmentsTotal = (adjustments ?? []).reduce(
    (sum, a) => sum + Number(a.amount),
    0
  );

  // Build 12-month collection series
  const monthBuckets = new Map<string, MonthlyCollectionPoint>();
  for (let i = 11; i >= 0; i--) {
    const d = startOfMonth(subMonths(new Date(), i));
    const key = format(d, "yyyy-MM");
    monthBuckets.set(key, {
      monthKey: key,
      label: format(d, "MMM yy"),
      cash: 0,
      upi: 0,
      total: 0,
    });
  }

  for (const p of paymentRows) {
    const key = p.payment_date.slice(0, 7);
    const bucket = monthBuckets.get(key);
    if (!bucket) continue;
    const amt = Number(p.amount);
    if (p.payment_method === "cash") {
      bucket.cash += amt;
    } else {
      bucket.upi += amt;
    }
    bucket.total += amt;
  }

  const recentRegistrations: RecentRegistrationItem[] = activeMemberList
    .slice(0, 6)
    .map((m) => {
      const latest = latestByMember.get(m.id);
      return {
        memberId: m.id,
        fullName: m.full_name,
        phone: m.phone,
        joiningDate: m.joining_date,
        planName: latest?.plan_name_snapshot ?? null,
        membershipStatus: latest?.membership_status ?? null,
      };
    });

  const recentPayments: RecentPaymentItem[] = paymentRows
    .slice(0, 6)
    .map((p) => {
      const billArr = Array.isArray(p.bill) ? p.bill : p.bill ? [p.bill] : [];
      const memberObj = Array.isArray(p.member) ? p.member[0] : p.member;
      const collectorObj = Array.isArray(p.collector)
        ? p.collector[0]
        : p.collector;
      return {
        paymentId: p.id,
        billNumber: billArr[0]?.bill_number ?? "—",
        memberId: p.member_id,
        memberName: memberObj?.full_name ?? "Member",
        amount: Number(p.amount),
        paymentMethod: p.payment_method as "cash" | "upi",
        paymentDate: p.payment_date,
        collectedByName: collectorObj?.full_name ?? "Staff",
      };
    });

  return {
    stats: {
      totalMembers: activeMemberList.length,
      activeMembers: activeCount,
      newMembersThisMonth,
      expiringMemberships: expiringCount,
      expiredMemberships: expiredCount,
      pendingPaymentsCount: pendingRows.length,
      totalOutstandingAmount,
      totalCollectionThisMonth: Math.max(
        thisMonthPaymentsTotal + thisMonthAdjustmentsTotal,
        0
      ),
    },
    expiryAlerts,
    recentRegistrations,
    recentPayments,
    monthlyCollections: Array.from(monthBuckets.values()),
    whatsappAutomation: {
      pendingReminders: expiringCount + expiredCount + pendingRows.length,
      expiring3Days: expiryAlerts.filter(
        (a) => a.daysRemaining >= 2 && a.daysRemaining <= 3
      ).length,
      expiringTomorrow: expiryAlerts.filter(
        (a) => a.daysRemaining >= 0 && a.daysRemaining <= 1
      ).length,
      expiredCount,
      receiptsAwaitingSharing: receiptsAwaitingCount ?? 0,
      sentManuallyCount: sentManuallyCount ?? 0,
    },
  };
}

export async function getTrainerDashboardData(
  trainerId: string
): Promise<TrainerDashboardData> {
  const supabase = await createClient();
  const todayIST = getTodayIST();
  const monthStartIST = `${todayIST.slice(0, 7)}-01`;

  const [{ data: members }, { data: financials }, { data: myPayments }] =
    await Promise.all([
      supabase
        .from("members")
        .select("id, full_name, phone, joining_date, is_archived, created_at")
        .eq("is_archived", false)
        .order("created_at", { ascending: false }),
      supabase
        .from("membership_financials")
        .select(
          "id, member_id, plan_name_snapshot, end_date, outstanding_amount, days_remaining, membership_status"
        ),
      supabase
        .from("payments")
        .select(
          "id, member_id, amount, payment_method, payment_date, created_at, member:members!payments_member_id_fkey(full_name), bill:bills(bill_number)"
        )
        .eq("collected_by", trainerId)
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

  const activeMemberList = members ?? [];
  const memberMap = new Map(activeMemberList.map((m) => [m.id, m]));
  const financialRows = (financials ?? []).filter((f) =>
    memberMap.has(f.member_id)
  );
  const latestByMember = getLatestMembershipsByMember(financialRows);

  let activeCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;
  const expiryAlerts: ExpiryAlertItem[] = [];

  for (const [memberId, ms] of latestByMember.entries()) {
    const member = memberMap.get(memberId);
    if (!member) continue;

    if (ms.membership_status === "active") {
      activeCount += 1;
    } else if (ms.membership_status === "expiring_soon") {
      activeCount += 1;
      expiringCount += 1;
    } else if (ms.membership_status === "expired") {
      expiredCount += 1;
    }

    if (
      ms.membership_status === "expiring_soon" ||
      ms.membership_status === "expired"
    ) {
      expiryAlerts.push({
        membershipId: ms.id,
        memberId,
        memberName: member.full_name,
        memberPhone: member.phone,
        planName: ms.plan_name_snapshot,
        endDate: ms.end_date,
        daysRemaining: ms.days_remaining,
        membershipStatus: ms.membership_status,
      });
    }
  }

  expiryAlerts.sort((a, b) => a.daysRemaining - b.daysRemaining);

  const pendingIndividualPaymentsCount = financialRows.filter(
    (f) => Number(f.outstanding_amount) > 0
  ).length;

  const newRegistrationsThisMonth = activeMemberList.filter(
    (m) => m.joining_date >= monthStartIST
  ).length;

  const recentRegistrations: RecentRegistrationItem[] = activeMemberList
    .slice(0, 6)
    .map((m) => {
      const latest = latestByMember.get(m.id);
      return {
        memberId: m.id,
        fullName: m.full_name,
        phone: m.phone,
        joiningDate: m.joining_date,
        planName: latest?.plan_name_snapshot ?? null,
        membershipStatus: latest?.membership_status ?? null,
      };
    });

  const myRecentPayments: RecentPaymentItem[] = (myPayments ?? []).map((p) => {
    const billArr = Array.isArray(p.bill) ? p.bill : p.bill ? [p.bill] : [];
    const memberObj = Array.isArray(p.member) ? p.member[0] : p.member;
    return {
      paymentId: p.id,
      billNumber: billArr[0]?.bill_number ?? "—",
      memberId: p.member_id,
      memberName: memberObj?.full_name ?? "Member",
      amount: Number(p.amount),
      paymentMethod: p.payment_method as "cash" | "upi",
      paymentDate: p.payment_date,
      collectedByName: "You",
    };
  });

  return {
    stats: {
      accessibleMembers: activeMemberList.length,
      activeMembers: activeCount,
      newRegistrationsThisMonth,
      expiringMemberships: expiringCount,
      expiredMemberships: expiredCount,
      pendingIndividualPaymentsCount,
    },
    expiryAlerts,
    recentRegistrations,
    myRecentPayments,
  };
}
