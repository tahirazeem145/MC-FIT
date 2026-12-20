import { requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import { getMembershipsPageData } from "@/lib/memberships/queries";
import { MembershipsClient } from "@/components/memberships/memberships-client";

export default async function MembershipsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const staff = await requireStaff();
  const params = await searchParams;
  const data = await getMembershipsPageData({});

  return (
    <MembershipsClient
      memberships={data.memberships}
      plans={data.plans}
      memberOptions={data.memberOptions}
      isOwner={staff.role === USER_ROLES.OWNER}
      initialStatus={params.status ?? "all"}
    />
  );
}
