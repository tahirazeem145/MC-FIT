import { requireStaff } from "@/lib/auth/get-current-user";

export default async function PaymentsPage() {
  await requireStaff();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
        Payments &amp; Bills
      </h1>
      <p className="text-sm text-neutral-500">
        Cash/UPI collections, installments, and receipts (coming in Phases 7–8).
      </p>
    </div>
  );
}
