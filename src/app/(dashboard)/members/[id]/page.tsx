import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/get-current-user";
import { getMemberProfile } from "@/lib/members/queries";
import { MemberProfileClient } from "@/components/members/member-profile-client";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;

  const data = await getMemberProfile(id);
  if (!data) {
    notFound();
  }

  return <MemberProfileClient data={data} />;
}
