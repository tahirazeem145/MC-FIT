import { createClient } from "@/lib/supabase/server";
import type { Member } from "@/types/database";

export interface MemberListRow extends Member {
  latest_plan_name: string | null;
  latest_end_date: string | null;
  membership_status: "active" | "expiring_soon" | "expired" | null;
  outstanding_amount: number;
}

export interface MembersListResult {
  members: MemberListRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export async function getMembersList({
  search = "",
  archived = false,
  page = 1,
  pageSize = 15,
}: {
  search?: string;
  archived?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<MembersListResult> {
  const supabase = await createClient();
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("members")
    .select("*", { count: "exact" })
    .eq("is_archived", archived)
    .order("created_at", { ascending: false })
    .range(from, to);

  const cleanSearch = search.trim();
  if (cleanSearch) {
    query = query.or(
      `full_name.ilike.%${cleanSearch}%,phone.ilike.%${cleanSearch}%`
    );
  }

  const { data: members, count } = await query;
  const memberList = (members ?? []) as Member[];

  if (memberList.length === 0) {
    return {
      members: [],
      totalCount: count ?? 0,
      page: safePage,
      pageSize,
    };
  }

  const memberIds = memberList.map((m) => m.id);
  const { data: financials } = await supabase
    .from("membership_financials")
    .select(
      "member_id, plan_name_snapshot, end_date, membership_status, outstanding_amount"
    )
    .in("member_id", memberIds)
    .order("end_date", { ascending: false });

  const latestMap = new Map<
    string,
    {
      plan_name_snapshot: string;
      end_date: string;
      membership_status: "active" | "expiring_soon" | "expired";
    }
  >();
  const outstandingMap = new Map<string, number>();

  for (const row of financials ?? []) {
    if (!latestMap.has(row.member_id)) {
      latestMap.set(row.member_id, {
        plan_name_snapshot: row.plan_name_snapshot,
        end_date: row.end_date,
        membership_status: row.membership_status,
      });
    }
    outstandingMap.set(
      row.member_id,
      (outstandingMap.get(row.member_id) ?? 0) + Number(row.outstanding_amount)
    );
  }

  const enriched: MemberListRow[] = memberList.map((m) => {
    const latest = latestMap.get(m.id);
    return {
      ...m,
      latest_plan_name: latest?.plan_name_snapshot ?? null,
      latest_end_date: latest?.end_date ?? null,
      membership_status: latest?.membership_status ?? null,
      outstanding_amount: outstandingMap.get(m.id) ?? 0,
    };
  });

  return {
    members: enriched,
    totalCount: count ?? enriched.length,
    page: safePage,
    pageSize,
  };
}

export interface MemberMembershipHistory {
  id: string;
  plan_name_snapshot: string;
  start_date: string;
  end_date: string;
  fee_amount: number;
  total_paid: number;
  outstanding_amount: number;
  membership_status: "active" | "expiring_soon" | "expired";
  payment_status: "paid" | "partially_paid" | "pending" | "overdue";
  payment_due_date: string | null;
}

export interface MemberPaymentHistory {
  id: string;
  membership_id: string;
  amount: number;
  payment_method: "cash" | "upi";
  transaction_ref: string | null;
  payment_date: string;
  bill_id: string | null;
  bill_number: string | null;
  collected_by_name: string;
}

export interface MemberProfileData {
  member: Member;
  memberships: MemberMembershipHistory[];
  payments: MemberPaymentHistory[];
  summary: {
    totalFees: number;
    totalPaid: number;
    totalOutstanding: number;
  };
}

export async function getMemberProfile(
  memberId: string
): Promise<MemberProfileData | null> {
  const supabase = await createClient();

  const [{ data: member }, { data: memberships }, { data: payments }] =
    await Promise.all([
      supabase.from("members").select("*").eq("id", memberId).single(),
      supabase
        .from("membership_financials")
        .select("*")
        .eq("member_id", memberId)
        .order("start_date", { ascending: false }),
      supabase
        .from("payments")
        .select(
          "id, membership_id, amount, payment_method, transaction_ref, payment_date, created_at, collector:profiles!payments_collected_by_fkey(full_name), bill:bills(id, bill_number)"
        )
        .eq("member_id", memberId)
        .order("created_at", { ascending: false }),
    ]);

  if (!member) {
    return null;
  }

  const membershipRows: MemberMembershipHistory[] = (memberships ?? []).map(
    (ms) => ({
      id: ms.id,
      plan_name_snapshot: ms.plan_name_snapshot,
      start_date: ms.start_date,
      end_date: ms.end_date,
      fee_amount: Number(ms.fee_amount),
      total_paid: Number(ms.total_paid),
      outstanding_amount: Number(ms.outstanding_amount),
      membership_status: ms.membership_status,
      payment_status: ms.payment_status,
      payment_due_date: ms.payment_due_date,
    })
  );

  const paymentRows: MemberPaymentHistory[] = (payments ?? []).map((p) => {
    const billArr = Array.isArray(p.bill) ? p.bill : p.bill ? [p.bill] : [];
    const collectorObj = Array.isArray(p.collector)
      ? p.collector[0]
      : p.collector;
    return {
      id: p.id,
      membership_id: p.membership_id,
      amount: Number(p.amount),
      payment_method: p.payment_method as "cash" | "upi",
      transaction_ref: p.transaction_ref,
      payment_date: p.payment_date,
      bill_id: billArr[0]?.id ?? null,
      bill_number: billArr[0]?.bill_number ?? null,
      collected_by_name: collectorObj?.full_name ?? "Staff",
    };
  });

  const totalFees = membershipRows.reduce((sum, m) => sum + m.fee_amount, 0);
  const totalPaid = membershipRows.reduce((sum, m) => sum + m.total_paid, 0);
  const totalOutstanding = membershipRows.reduce(
    (sum, m) => sum + m.outstanding_amount,
    0
  );

  return {
    member: member as Member,
    memberships: membershipRows,
    payments: paymentRows,
    summary: {
      totalFees,
      totalPaid,
      totalOutstanding,
    },
  };
}
