import { requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import { getPaymentsPageData } from "@/lib/payments/queries";
import { PaymentsClient } from "@/components/payments/payments-client";

export default async function PaymentsPage() {
  const staff = await requireStaff();
  const data = await getPaymentsPageData(staff);

  return (
    <PaymentsClient
      pendingBalances={data.pendingBalances}
      payments={data.payments}
      upiSettings={data.upiSettings}
      isOwner={staff.role === USER_ROLES.OWNER}
    />
  );
}
