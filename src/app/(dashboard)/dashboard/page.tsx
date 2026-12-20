import { requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import {
  getOwnerDashboardData,
  getTrainerDashboardData,
} from "@/lib/dashboard/queries";
import { OwnerDashboard } from "@/components/dashboard/owner-dashboard";
import { TrainerDashboard } from "@/components/dashboard/trainer-dashboard";

export default async function DashboardPage() {
  const staff = await requireStaff();

  if (staff.role === USER_ROLES.OWNER) {
    const data = await getOwnerDashboardData();
    return <OwnerDashboard data={data} />;
  }

  const data = await getTrainerDashboardData(staff.id);
  return <TrainerDashboard trainerName={staff.full_name} data={data} />;
}
