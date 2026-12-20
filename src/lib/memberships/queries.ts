import { createClient } from "@/lib/supabase/server";
import type { MembershipPlan } from "@/types/database";

export interface MembershipRow {
  id: string;
  member_id: string;
  member_name: string;
  member_phone: string;
  plan_name_snapshot: string;
  start_date: string;
  end_date: string;
  fee_amount: number;
  total_paid: number;
  outstanding_amount: number;
  days_remaining: number;
  membership_status: "active" | "expiring_soon" | "expired";
  payment_status: "paid" | "partially_paid" | "pending" | "overdue";
  renewed_from_id: string | null;
}

export interface MemberOption {
  id: string;
  full_name: string;
  phone: string;
  latest_membership_id: string | null;
  latest_end_date: string | null;
}

export interface MembershipsPageData {
  memberships: MembershipRow[];
  plans: MembershipPlan[];
  memberOptions: MemberOption[];
}

export async function getMembershipsPageData({
  status = "all",
  search = "",
}: {
  status?: string;
  search?: string;
}): Promise<MembershipsPageData> {
  const supabase = await createClient();

  const [{ data: plans }, { data: members }, { data: financials }] =
    await Promise.all([
      supabase
        .from("membership_plans")
        .select("*")
        .order("price", { ascending: true }),
      supabase
        .from("members")
        .select("id, full_name, phone, is_archived")
        .eq("is_archived", false)
        .order("full_name", { ascending: true }),
      supabase
        .from("membership_financials")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

  const activeMembers = members ?? [];
  const memberMap = new Map(activeMembers.map((m) => [m.id, m]));

  const latestByMember = new Map<
    string,
    { id: string; end_date: string }
  >();

  for (const f of financials ?? []) {
    const existing = latestByMember.get(f.member_id);
    if (!existing || f.end_date > existing.end_date) {
      latestByMember.set(f.member_id, { id: f.id, end_date: f.end_date });
    }
  }

  const memberOptions: MemberOption[] = activeMembers.map((m) => {
    const latest = latestByMember.get(m.id);
    return {
      id: m.id,
      full_name: m.full_name,
      phone: m.phone,
      latest_membership_id: latest?.id ?? null,
      latest_end_date: latest?.end_date ?? null,
    };
  });

  const cleanSearch = search.trim().toLowerCase();

  let rows: MembershipRow[] = (financials ?? [])
    .filter((f) => memberMap.has(f.member_id))
    .map((f) => {
      const m = memberMap.get(f.member_id)!;
      return {
        id: f.id,
        member_id: f.member_id,
        member_name: m.full_name,
        member_phone: m.phone,
        plan_name_snapshot: f.plan_name_snapshot,
        start_date: f.start_date,
        end_date: f.end_date,
        fee_amount: Number(f.fee_amount),
        total_paid: Number(f.total_paid),
        outstanding_amount: Number(f.outstanding_amount),
        days_remaining: f.days_remaining,
        membership_status: f.membership_status,
        payment_status: f.payment_status,
        renewed_from_id: f.renewed_from_id,
      };
    });

  if (status && status !== "all") {
    rows = rows.filter((r) => r.membership_status === status);
  }

  if (cleanSearch) {
    rows = rows.filter(
      (r) =>
        r.member_name.toLowerCase().includes(cleanSearch) ||
        r.member_phone.includes(cleanSearch) ||
        r.plan_name_snapshot.toLowerCase().includes(cleanSearch)
    );
  }

  return {
    memberships: rows,
    plans: (plans ?? []) as MembershipPlan[],
    memberOptions,
  };
}
