import { requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";

export default async function DashboardPage() {
  const staff = await requireStaff();
  const isOwner = staff.role === USER_ROLES.OWNER;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
          {isOwner ? "Owner Dashboard" : "Trainer Operational Dashboard"}
        </h1>
        <p className="text-sm text-neutral-500">
          Signed in as <span className="font-medium">{staff.full_name}</span> (
          {staff.role.toUpperCase()}). Live dashboard metrics will be built in Phase 4.
        </p>
      </div>
    </div>
  );
}
