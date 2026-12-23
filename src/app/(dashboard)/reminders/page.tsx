import { requireStaff } from "@/lib/auth/get-current-user";
import { getRemindersPageData } from "@/lib/reminders/queries";
import { RemindersClient } from "@/components/reminders/reminders-client";

export default async function RemindersPage() {
  await requireStaff();
  const data = await getRemindersPageData();

  return (
    <RemindersClient
      stats={data.stats}
      candidates={data.candidates}
      receiptsAwaiting={data.receiptsAwaiting}
      history={data.history}
      autoRemindersEnabled={data.autoRemindersEnabled}
    />
  );
}
