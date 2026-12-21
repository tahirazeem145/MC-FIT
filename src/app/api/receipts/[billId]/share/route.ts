import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaff } from "@/lib/auth/get-current-user";
import { dispatchPaymentReceiptWhatsApp } from "@/lib/whatsapp/receipt-dispatch";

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

  const result = await dispatchPaymentReceiptWhatsApp({
    billId: bill.id,
    isRetry: true,
  });

  if (!result.configured) {
    return NextResponse.json({
      configured: false,
      sent: false,
      billNumber: bill.bill_number,
    });
  }

  if (result.status === "SKIPPED_NO_CONSENT") {
    return NextResponse.json(
      {
        configured: true,
        sent: false,
        error: "Member opted out of WhatsApp receipts.",
      },
      { status: 400 }
    );
  }

  if (result.status === "FAILED") {
    return NextResponse.json(
      {
        configured: true,
        sent: false,
        error: result.error ?? "Failed to send PDF via WhatsApp Cloud API.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    configured: true,
    sent: true,
    messageId: result.messageId,
    billNumber: bill.bill_number,
  });
}
