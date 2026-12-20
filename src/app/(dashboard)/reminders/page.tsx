import { requireStaff } from "@/lib/auth/get-current-user";

export default async function RemindersPage() {
  await requireStaff();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
        WhatsApp Reminders
      </h1>
      <p className="text-sm text-neutral-500">
        Expiry &amp; payment reminders and history (coming in Phase 9).
      </p>
    </div>
  );
}
