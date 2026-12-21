import { requireStaff } from "@/lib/auth/get-current-user";
import { createClient } from "@/lib/supabase/server";
import { USER_ROLES } from "@/lib/constants";
import { getMembersList } from "@/lib/members/queries";
import { MembersClient } from "@/components/members/members-client";
import type { MembershipPlan } from "@/types/database";
import type { UpiSettingsInfo } from "@/lib/payments/queries";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; page?: string }>;
}) {
  const staff = await requireStaff();
  const params = await searchParams;
  const search = params.q ?? "";
  const tab = params.tab === "archived" ? "archived" : "active";
  const page = Math.max(1, Number(params.page ?? "1") || 1);

  const supabase = await createClient();

  const [data, { data: plans }, { data: settings }] = await Promise.all([
    getMembersList({
      search,
      archived: tab === "archived",
      page,
      pageSize: 15,
    }),
    supabase
      .from("membership_plans")
      .select("*")
      .eq("is_active", true)
      .order("duration_months", { ascending: true, nullsFirst: false })
      .order("price", { ascending: true }),
    supabase
      .from("gym_settings")
      .select("gym_name, upi_id, upi_qr_url")
      .eq("id", 1)
      .single(),
  ]);

  const upiSettings: UpiSettingsInfo = {
    gym_name: settings?.gym_name ?? "MC FIT TRICHY",
    upi_id: settings?.upi_id ?? null,
    upi_qr_url: settings?.upi_qr_url ?? null,
  };

  return (
    <MembersClient
      members={data.members}
      totalCount={data.totalCount}
      page={data.page}
      pageSize={data.pageSize}
      initialSearch={search}
      initialTab={tab}
      plans={(plans ?? []) as MembershipPlan[]}
      upiSettings={upiSettings}
      isOwner={staff.role === USER_ROLES.OWNER}
    />
  );
}
