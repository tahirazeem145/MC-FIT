import { requireStaff } from "@/lib/auth/get-current-user";

export default async function MembershipsPage() {
  await requireStaff();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
        Memberships
      </h1>
      <p className="text-sm text-neutral-500">
        Membership plans, registrations, and renewals (coming in Phase 6).
      </p>
    </div>
  );
}
