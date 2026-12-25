import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { createAdminClient } from "@/lib/supabase/admin";
import { ReceiptPdfDocument } from "@/components/receipts/receipt-pdf";
import {
  checkWhatsAppTemplateApproved,
  getWhatsAppTemplateName,
  isWhatsAppCloudConfigured,
  normalizeWhatsAppDigits,
  sendReceiptTemplateWithMedia,
  uploadWhatsAppMediaPdf,
} from "@/lib/whatsapp/cloud-api";
import type { BillSnapshot } from "@/types/bill";

export interface DispatchReceiptResult {
  status: "SENT" | "FAILED" | "SKIPPED_NO_CONSENT" | "ALREADY_SENT";
  configured: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Generates the receipt PDF, uploads it to Meta Media API, and sends it via
 * approved Utility Template (or free-form document if no template configured).
 * Idempotent on (payment_id, 'payment_receipt') unless isRetry=true.
 * Never throws or rolls back the payment if WhatsApp delivery fails.
 */
export async function dispatchPaymentReceiptWhatsApp(params: {
  billId: string;
  isRetry?: boolean;
}): Promise<DispatchReceiptResult> {
  const admin = createAdminClient();

  try {
    const { data: bill, error: billErr } = await admin
      .from("bills")
      .select(
        "id, payment_id, bill_number, snapshot, payment:payments!bills_payment_id_fkey(member_id, amount)"
      )
      .eq("id", params.billId)
      .single();

    if (billErr || !bill) {
      return {
        status: "FAILED",
        configured: isWhatsAppCloudConfigured(),
        error: "Bill not found for WhatsApp delivery.",
      };
    }

    const paymentObj = Array.isArray(bill.payment)
      ? bill.payment[0]
      : bill.payment;
    const memberId = paymentObj?.member_id;
    const paymentId = bill.payment_id;
    const snapshot = bill.snapshot as BillSnapshot;

    if (!memberId || !paymentId) {
      return {
        status: "FAILED",
        configured: isWhatsAppCloudConfigured(),
        error: "Missing payment or member reference.",
      };
    }

    const { data: member } = await admin
      .from("members")
      .select("whatsapp_receipt_consent, phone, full_name")
      .eq("id", memberId)
      .single();

    const recipientDigits = normalizeWhatsAppDigits(
      member?.phone ?? snapshot.member_phone
    );
    const idempotencyKey = `${paymentId}:payment_receipt`;

    // Check existing delivery log
    const { data: existing } = await admin
      .from("whatsapp_messages")
      .select("id, status, attempt_count, wa_message_id")
      .eq("payment_id", paymentId)
      .eq("message_type", "payment_receipt")
      .maybeSingle();

    if (
      existing &&
      !params.isRetry &&
      ["SENT", "DELIVERED", "READ"].includes(existing.status)
    ) {
      return {
        status: "ALREADY_SENT",
        configured: isWhatsAppCloudConfigured(),
        messageId: existing.wa_message_id ?? undefined,
      };
    }

    // Enforce customer consent
    if (member && member.whatsapp_receipt_consent === false) {
      await admin.from("whatsapp_messages").upsert(
        {
          payment_id: paymentId,
          bill_id: bill.id,
          member_id: memberId,
          message_type: "payment_receipt",
          idempotency_key: idempotencyKey,
          recipient_phone: recipientDigits || snapshot.member_phone,
          delivery_mode: "template",
          status: "SKIPPED_NO_CONSENT",
          error_message: "Member opted out of WhatsApp receipts.",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "payment_id,message_type" }
      );
      return {
        status: "SKIPPED_NO_CONSENT",
        configured: isWhatsAppCloudConfigured(),
      };
    }

    const templateName = getWhatsAppTemplateName();
    const nextAttempt = (existing?.attempt_count ?? 0) + 1;

    await admin.from("whatsapp_messages").upsert(
      {
        payment_id: paymentId,
        bill_id: bill.id,
        member_id: memberId,
        message_type: "payment_receipt",
        idempotency_key: idempotencyKey,
        recipient_phone: recipientDigits || snapshot.member_phone,
        delivery_mode: "template",
        template_name: templateName,
        status: "QUEUED",
        error_message: null,
        attempt_count: nextAttempt,
        last_attempted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "payment_id,message_type" }
    );

    if (!isWhatsAppCloudConfigured() || !templateName) {
      const msg = !isWhatsAppCloudConfigured()
        ? "WhatsApp Business Cloud API credentials are not configured yet."
        : "WHATSAPP_TEMPLATE_NAME is not configured; approved Utility template required outside the 24-hour window.";
      await admin
        .from("whatsapp_messages")
        .update({
          status: "FAILED",
          error_message: msg,
          updated_at: new Date().toISOString(),
        })
        .eq("payment_id", paymentId)
        .eq("message_type", "payment_receipt");

      return {
        status: "FAILED",
        configured: isWhatsAppCloudConfigured(),
        error: msg,
      };
    }

    const approval = await checkWhatsAppTemplateApproved(templateName);
    if (!approval.approved) {
      const msg =
        approval.reason ??
        `Template "${templateName}" is not APPROVED yet; queued safely for retry.`;
      await admin
        .from("whatsapp_messages")
        .update({
          status: "FAILED",
          error_message: msg,
          updated_at: new Date().toISOString(),
        })
        .eq("payment_id", paymentId)
        .eq("message_type", "payment_receipt");

      return { status: "FAILED", configured: true, error: msg };
    }

    // Generate PDF using existing ReceiptPdfDocument
    const pdfBuffer = await renderToBuffer(
      React.createElement(ReceiptPdfDocument, { data: snapshot }) as never
    );
    const filename = `${bill.bill_number}.pdf`;

    // Upload PDF to Meta Media endpoint
    const mediaRes = await uploadWhatsAppMediaPdf(
      new Uint8Array(pdfBuffer),
      filename
    );

    if (!mediaRes.ok || !mediaRes.mediaId) {
      await admin
        .from("whatsapp_messages")
        .update({
          status: "FAILED",
          error_message: mediaRes.error ?? "PDF media upload failed.",
          updated_at: new Date().toISOString(),
        })
        .eq("payment_id", paymentId)
        .eq("message_type", "payment_receipt");

      return {
        status: "FAILED",
        configured: true,
        error: mediaRes.error ?? "PDF media upload failed.",
      };
    }

    const amountPlain = Number(snapshot.current_payment).toLocaleString(
      "en-IN",
      { maximumFractionDigits: 2 }
    );

    const sendRes = await sendReceiptTemplateWithMedia({
      toPhone: recipientDigits,
      mediaId: mediaRes.mediaId,
      filename,
      memberName: snapshot.member_name,
      amountPlain,
      billNumber: bill.bill_number,
      templateName,
    });

    if (!sendRes.ok) {
      await admin
        .from("whatsapp_messages")
        .update({
          status: "FAILED",
          media_id: mediaRes.mediaId,
          error_message: sendRes.error ?? "WhatsApp message delivery failed.",
          updated_at: new Date().toISOString(),
        })
        .eq("payment_id", paymentId)
        .eq("message_type", "payment_receipt");

      return {
        status: "FAILED",
        configured: true,
        error: sendRes.error,
      };
    }

    await admin
      .from("whatsapp_messages")
      .update({
        status: "SENT",
        media_id: mediaRes.mediaId,
        wa_message_id: sendRes.messageId ?? null,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("payment_id", paymentId)
      .eq("message_type", "payment_receipt");

    return {
      status: "SENT",
      configured: true,
      messageId: sendRes.messageId,
    };
  } catch (err) {
    return {
      status: "FAILED",
      configured: isWhatsAppCloudConfigured(),
      error: err instanceof Error ? err.message : "Unexpected WhatsApp error.",
    };
  }
}
