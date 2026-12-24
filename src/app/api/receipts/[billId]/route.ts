import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaff } from "@/lib/auth/get-current-user";
import { ReceiptPdfDocument } from "@/components/receipts/receipt-pdf";
import type { BillSnapshot } from "@/types/bill";

const billIdSchema = z.string().uuid();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ billId: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { billId } = await params;
  if (!billIdSchema.safeParse(billId).success) {
    return NextResponse.json({ error: "Invalid receipt ID" }, { status: 400 });
  }

  const supabase = await createClient();

  const { data: bill, error } = await supabase
    .from("bills")
    .select("id, bill_number, snapshot")
    .eq("id", billId)
    .single();

  if (error || !bill) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const snapshot = bill.snapshot as BillSnapshot;
  const pdfBuffer = await renderToBuffer(
    React.createElement(ReceiptPdfDocument, { data: snapshot }) as never
  );
  const safeFilename = bill.bill_number.replace(/[^A-Za-z0-9_-]/g, "_");

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFilename}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
