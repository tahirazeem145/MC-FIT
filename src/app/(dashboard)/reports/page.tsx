import { requireOwner } from "@/lib/auth/get-current-user";

export default async function ReportsPage() {
  await requireOwner();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
        Financial &amp; Membership Reports
      </h1>
      <p className="text-sm text-neutral-500">
        Owner-only analytics module (coming in Phase 10).
      </p>
    </div>
  );
}
