import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/get-current-user";
import { ReceiptViewClient } from "@/components/receipts/receipt-view-client";
import type { BillSnapshot } from "@/types/bill";

export default async function BillReceiptPage({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  await requireStaff();
  const { billId } = await params;
  const supabase = await createClient();

  const { data: bill } = await supabase
    .from("bills")
    .select("id, bill_number, snapshot, created_by, created_by_role, created_by_name")
    .eq("id", billId)
    .single();

  if (!bill) {
    notFound();
  }

  return (
    <ReceiptViewClient
      billId={bill.id}
      data={bill.snapshot as BillSnapshot}
      creator={{
        created_by: bill.created_by,
        created_by_role: bill.created_by_role,
        created_by_name: bill.created_by_name,
      }}
    />
  );
}
