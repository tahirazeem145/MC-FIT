import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { ReceiptPdfDocument } from "@/components/receipts/receipt-pdf";
import type { BillSnapshot } from "@/types/bill";

export const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24; // 24 hours (86,400 seconds)

const billIdSchema = z.string().uuid();

export interface StoredReceiptResult {
  ok: boolean;
  billId: string;
  billNumber?: string;
  storagePath?: string;
  signedUrl?: string;
  error?: string;
}

/**
 * Generates the receipt PDF, uploads it to the private Supabase `receipts` bucket,
 * stores `pdf_storage_path` on `bills`, and optionally returns a 24-hour signed download URL.
 * Never throws or rolls back a payment if storage upload fails.
 */
export async function ensureReceiptPdfStored(
  billId: string,
  options: { includeSignedUrl?: boolean } = {}
): Promise<StoredReceiptResult> {
  if (!billIdSchema.safeParse(billId).success) {
    return { ok: false, billId, error: "Invalid receipt ID." };
  }

  const includeSignedUrl = options.includeSignedUrl ?? true;
  const admin = createAdminClient();

  try {
    const { data: bill, error: billErr } = await admin
      .from("bills")
      .select("id, bill_number, snapshot, pdf_storage_path")
      .eq("id", billId)
      .single();

    if (billErr || !bill) {
      return { ok: false, billId, error: "Bill not found." };
    }

    const storagePath =
      bill.pdf_storage_path ?? `${bill.id}/${bill.bill_number}.pdf`;

    if (!bill.pdf_storage_path) {
      const snapshot = bill.snapshot as BillSnapshot;
      const pdfBuffer = await renderToBuffer(
        React.createElement(ReceiptPdfDocument, { data: snapshot }) as never
      );

      const { error: uploadErr } = await admin.storage
        .from("receipts")
        .upload(storagePath, new Uint8Array(pdfBuffer), {
          contentType: "application/pdf",
          upsert: true,
        });

      if (uploadErr) {
        return {
          ok: false,
          billId,
          error: "Failed to save PDF receipt to storage.",
        };
      }

      await admin
        .from("bills")
        .update({ pdf_storage_path: storagePath })
        .eq("id", bill.id);
    }

    if (!includeSignedUrl) {
      return {
        ok: true,
        billId: bill.id,
        billNumber: bill.bill_number,
        storagePath,
      };
    }

    const { data: signedData, error: signErr } = await admin.storage
      .from("receipts")
      .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

    if (signErr || !signedData?.signedUrl) {
      return {
        ok: false,
        billId,
        storagePath,
        error: "Failed to create signed receipt link.",
      };
    }

    return {
      ok: true,
      billId: bill.id,
      billNumber: bill.bill_number,
      storagePath,
      signedUrl: signedData.signedUrl,
    };
  } catch (err) {
    return {
      ok: false,
      billId,
      error: err instanceof Error ? err.message : "Failed to store PDF receipt.",
    };
  }
}
