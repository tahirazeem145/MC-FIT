import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaff } from "@/lib/auth/get-current-user";
import { ensureReceiptPdfStored } from "@/lib/receipts/storage";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ billId: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { billId } = await params;
  const supabase = await createClient();

  const { data: bill, error } = await supabase
    .from("bills")
    .select("id, bill_number")
    .eq("id", billId)
    .single();

  if (error || !bill) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const stored = await ensureReceiptPdfStored(bill.id);
  if (!stored.ok || !stored.signedUrl) {
    return NextResponse.json(
      { error: stored.error ?? "Failed to generate receipt link." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    billNumber: bill.bill_number,
    signedUrl: stored.signedUrl,
    storagePath: stored.storagePath,
  });
}
