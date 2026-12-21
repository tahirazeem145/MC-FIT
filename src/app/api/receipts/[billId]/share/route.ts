import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaff } from "@/lib/auth/get-current-user";
import { ReceiptPdfDocument } from "@/components/receipts/receipt-pdf";
import {
  isWhatsAppCloudConfigured,
  sendWhatsAppPdfDocument,
} from "@/lib/whatsapp/cloud-api";
import type { BillSnapshot } from "@/types/bill";

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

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

  const fileName = `${bill.bill_number}.pdf`;
  const storagePath = `${bill.id}/${fileName}`;
  const admin = createAdminClient();

  const { error: uploadError } = await admin.storage
    .from("receipts")
    .upload(storagePath, new Uint8Array(pdfBuffer), {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: "Failed to store PDF receipt for sharing." },
      { status: 500 }
    );
  }

  const { data: signedData, error: signError } = await admin.storage
    .from("receipts")
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

  if (signError || !signedData?.signedUrl) {
    return NextResponse.json(
      { error: "Failed to generate PDF receipt URL." },
      { status: 500 }
    );
  }

  if (!isWhatsAppCloudConfigured()) {
    return NextResponse.json({
      configured: false,
      sent: false,
      billNumber: bill.bill_number,
      signedUrl: signedData.signedUrl,
    });
  }

  const sendResult = await sendWhatsAppPdfDocument({
    toPhone: snapshot.member_phone,
    pdfUrl: signedData.signedUrl,
    filename: fileName,
  });

  if (!sendResult.ok) {
    return NextResponse.json(
      {
        configured: true,
        sent: false,
        error: sendResult.error ?? "Failed to send PDF via WhatsApp Cloud API.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    configured: true,
    sent: true,
    to: sendResult.to,
    messageId: sendResult.messageId,
    billNumber: bill.bill_number,
  });
}
