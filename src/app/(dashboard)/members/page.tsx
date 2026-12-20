import { requireStaff } from "@/lib/auth/get-current-user";
import { getMembersList } from "@/lib/members/queries";
import { MembersClient } from "@/components/members/members-client";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; page?: string }>;
}) {
  await requireStaff();
  const params = await searchParams;
  const search = params.q ?? "";
  const tab = params.tab === "archived" ? "archived" : "active";
  const page = Math.max(1, Number(params.page ?? "1") || 1);

  const data = await getMembersList({
    search,
    archived: tab === "archived",
    page,
    pageSize: 15,
  });

  return (
    <MembersClient
      members={data.members}
      totalCount={data.totalCount}
      page={data.page}
      pageSize={data.pageSize}
      initialSearch={search}
      initialTab={tab}
    />
  );
}
