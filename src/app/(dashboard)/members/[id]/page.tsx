import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import { getMemberProfile } from "@/lib/members/queries";
import { MemberProfileClient } from "@/components/members/member-profile-client";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await requireStaff();
  const { id } = await params;

  const data = await getMemberProfile(id);
  if (!data) {
    notFound();
  }

  return (
    <MemberProfileClient
      data={data}
      isOwner={staff.role === USER_ROLES.OWNER}
    />
  );
}
