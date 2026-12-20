import { format, startOfMonth } from "date-fns";
import { requireOwner } from "@/lib/auth/get-current-user";
import { getOwnerReportsData } from "@/lib/reports/queries";
import { getTodayIST } from "@/lib/utils/format";
import { ReportsClient } from "@/components/reports/reports-client";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireOwner();
  const params = await searchParams;
  const today = getTodayIST();
  const defaultFrom = format(startOfMonth(new Date()), "yyyy-MM-dd");

  const data = await getOwnerReportsData({
    fromDate: params.from ?? defaultFrom,
    toDate: params.to ?? today,
  });

  return <ReportsClient data={data} />;
}
