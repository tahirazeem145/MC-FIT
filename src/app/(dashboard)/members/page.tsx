import { requireStaff } from "@/lib/auth/get-current-user";

export default async function MembersPage() {
  await requireStaff();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
        Members
      </h1>
      <p className="text-sm text-neutral-500">
        Member registration, search, and profiles (coming in Phase 5).
      </p>
    </div>
  );
}
