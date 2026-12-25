"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner, requireStaff } from "@/lib/auth/get-current-user";
import { ensureReceiptPdfStored } from "@/lib/receipts/storage";
import { dispatchPaymentReceiptWhatsApp } from "@/lib/whatsapp/receipt-dispatch";
import { isWhatsAppCloudConfigured } from "@/lib/whatsapp/cloud-api";
import {
  adjustmentSchema,
  collectPaymentSchema,
  type AdjustmentValues,
  type CollectPaymentValues,
} from "@/lib/payments/schemas";

const billIdSchema = z.string().uuid();

export interface CollectPaymentResult {
  error?: string;
  billId?: string;
  billNumber?: string;
  duplicate?: boolean;
  whatsappStatus?: string;
  whatsappError?: string;
}

export async function collectPaymentAction(
  values: CollectPaymentValues
): Promise<CollectPaymentResult> {
  await requireStaff();
  const parsed = collectPaymentSchema.safeParse(values);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid payment details",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_payment", {
    p_membership_id: parsed.data.membership_id,
    p_amount: parsed.data.amount,
    p_payment_method: parsed.data.payment_method,
    p_payment_date: parsed.data.payment_date,
    p_transaction_ref: parsed.data.transaction_ref || null,
    p_idempotency_key: parsed.data.idempotency_key,
  });

  if (error) {
    return { error: error.message || "Failed to record payment." };
  }

  const result = data as {
    payment_id: string;
    bill_id: string;
    bill_number: string;
    duplicate: boolean;
  };

  let whatsappStatus: string | undefined;
  let whatsappError: string | undefined;

  if (result.bill_id && !result.duplicate) {
    const [, waRes] = await Promise.all([
      ensureReceiptPdfStored(result.bill_id, { includeSignedUrl: false }),
      dispatchPaymentReceiptWhatsApp({ billId: result.bill_id }),
    ]);
    whatsappStatus = waRes.status;
    whatsappError = waRes.error;
  }

  revalidatePath("/payments");
  revalidatePath("/memberships");
  revalidatePath("/members");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  return {
    billId: result.bill_id,
    billNumber: result.bill_number,
    duplicate: result.duplicate,
    whatsappStatus,
    whatsappError,
  };
}

export async function retryReceiptWhatsAppAction(billId: string) {
  await requireStaff();
  if (!billIdSchema.safeParse(billId).success) {
    return {
      status: "FAILED" as const,
      configured: isWhatsAppCloudConfigured(),
      error: "Invalid receipt ID.",
    };
  }
  const res = await dispatchPaymentReceiptWhatsApp({
    billId,
    isRetry: true,
  });
  revalidatePath("/payments");
  return res;
}

export async function markReceiptSharedAction(billId: string) {
  await requireStaff();
  if (!billIdSchema.safeParse(billId).success) {
    return { error: "Invalid receipt ID." };
  }
  const supabase = await createClient();

  const { error } = await supabase
    .from("bills")
    .update({ receipt_shared_at: new Date().toISOString() })
    .eq("id", billId);

  if (error) {
    return { error: "Failed to update receipt share status." };
  }

  revalidatePath("/payments");
  revalidatePath(`/payments/bills/${billId}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { success: true };
}

export async function recordAdjustmentAction(values: AdjustmentValues) {
  await requireOwner();
  const parsed = adjustmentSchema.safeParse(values);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid adjustment details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_payment_adjustment", {
    p_payment_id: parsed.data.payment_id,
    p_amount: parsed.data.amount,
    p_adjustment_type: parsed.data.adjustment_type,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return { error: error.message || "Failed to record adjustment." };
  }

  revalidatePath("/payments");
  revalidatePath("/memberships");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  return { success: true };
}
