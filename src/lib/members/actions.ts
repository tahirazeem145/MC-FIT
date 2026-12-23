"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner, requireStaff } from "@/lib/auth/get-current-user";
import {
  memberFormSchema,
  registerCompleteMemberSchema,
  type MemberFormValues,
  type RegisterCompleteMemberValues,
} from "@/lib/members/schemas";
import { USER_ROLES } from "@/lib/constants";
import { ensureReceiptPdfStored } from "@/lib/receipts/storage";
import { dispatchPaymentReceiptWhatsApp } from "@/lib/whatsapp/receipt-dispatch";

export interface MemberActionResult {
  error?: string;
  memberId?: string;
}

export async function createMemberAction(
  values: MemberFormValues
): Promise<MemberActionResult> {
  const staff = await requireStaff();
  const parsed = memberFormSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createClient();
  const payload = {
    full_name: parsed.data.full_name,
    phone: parsed.data.phone,
    email: parsed.data.email ? parsed.data.email : null,
    gender:
      parsed.data.gender && parsed.data.gender !== "none"
        ? parsed.data.gender
        : null,
    joining_date: parsed.data.joining_date,
    notes: parsed.data.notes ? parsed.data.notes : null,
    created_by: staff.id,
  };

  const { data, error } = await supabase
    .from("members")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "A member with this phone number is already registered." };
    }
    return { error: "Failed to register member. Please try again." };
  }

  await supabase.from("audit_logs").insert({
    user_id: staff.id,
    action: "member.created",
    entity_type: "member",
    entity_id: data.id,
    details: { full_name: payload.full_name, phone: payload.phone },
  });

  revalidatePath("/members");
  revalidatePath("/dashboard");

  return { memberId: data.id };
}

export async function updateMemberAction(
  memberId: string,
  values: MemberFormValues
): Promise<MemberActionResult> {
  const staff = await requireStaff();
  const parsed = memberFormSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createClient();
  const payload = {
    full_name: parsed.data.full_name,
    phone: parsed.data.phone,
    email: parsed.data.email ? parsed.data.email : null,
    gender:
      parsed.data.gender && parsed.data.gender !== "none"
        ? parsed.data.gender
        : null,
    joining_date: parsed.data.joining_date,
    notes: parsed.data.notes ? parsed.data.notes : null,
  };

  const { error } = await supabase
    .from("members")
    .update(payload)
    .eq("id", memberId);

  if (error) {
    if (error.code === "23505") {
      return { error: "Another member already uses this phone number." };
    }
    return { error: "Failed to update member details." };
  }

  await supabase.from("audit_logs").insert({
    user_id: staff.id,
    action: "member.updated",
    entity_type: "member",
    entity_id: memberId,
    details: { full_name: payload.full_name, phone: payload.phone },
  });

  revalidatePath("/members");
  revalidatePath(`/members/${memberId}`);
  revalidatePath("/dashboard");

  return { memberId };
}

export async function toggleArchiveMemberAction(
  memberId: string,
  archive: boolean
): Promise<MemberActionResult> {
  const staff = await requireStaff();
  const supabase = await createClient();

  const { error } = await supabase
    .from("members")
    .update({ is_archived: archive })
    .eq("id", memberId);

  if (error) {
    return {
      error: archive
        ? "Failed to archive member."
        : "Failed to restore member.",
    };
  }

  await supabase.from("audit_logs").insert({
    user_id: staff.id,
    action: archive ? "member.archived" : "member.restored",
    entity_type: "member",
    entity_id: memberId,
    details: { is_archived: archive },
  });

  revalidatePath("/members");
  revalidatePath(`/members/${memberId}`);
  revalidatePath("/dashboard");

  return { memberId };
}

export async function deleteMemberAction(
  memberId: string
): Promise<MemberActionResult> {
  const owner = await requireOwner();
  const admin = createAdminClient();

  const { data: member } = await admin
    .from("members")
    .select("id, full_name, phone")
    .eq("id", memberId)
    .single();

  if (!member) {
    return { error: "Member not found." };
  }

  // Gather linked payment IDs & stored receipt PDF paths before deleting
  const { data: payments } = await admin
    .from("payments")
    .select("id")
    .eq("member_id", memberId);

  const paymentIds = (payments ?? []).map((p) => p.id);

  if (paymentIds.length > 0) {
    const { data: bills } = await admin
      .from("bills")
      .select("id, bill_number, pdf_storage_path")
      .in("payment_id", paymentIds);

    const storagePaths = (bills ?? [])
      .map((b) => b.pdf_storage_path ?? `${b.id}/${b.bill_number}.pdf`)
      .filter(Boolean);

    if (storagePaths.length > 0) {
      await admin.storage.from("receipts").remove(storagePaths);
    }

    await admin.from("whatsapp_messages").delete().in("payment_id", paymentIds);
    await admin.from("bills").delete().in("payment_id", paymentIds);
    await admin
      .from("payment_adjustments")
      .delete()
      .in("payment_id", paymentIds);
  }

  await admin
    .from("whatsapp_announcement_recipients")
    .delete()
    .eq("member_id", memberId);
  await admin.from("reminders").delete().eq("member_id", memberId);
  await admin.from("payments").delete().eq("member_id", memberId);
  await admin.from("memberships").delete().eq("member_id", memberId);

  const { error: deleteErr } = await admin
    .from("members")
    .delete()
    .eq("id", memberId);

  if (deleteErr) {
    return { error: `Failed to delete member: ${deleteErr.message}` };
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "member.deleted",
    entity_type: "member",
    entity_id: memberId,
    details: { full_name: member.full_name, phone: member.phone },
  });

  revalidatePath("/members");
  revalidatePath("/memberships");
  revalidatePath("/payments");
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  return { memberId };
}

export interface CompleteRegistrationResult {
  error?: string;
  memberId?: string;
  membershipId?: string | null;
  paymentId?: string | null;
  billId?: string | null;
  billNumber?: string | null;
  duplicate?: boolean;
  whatsappStatus?: string;
  whatsappError?: string;
}

export async function registerCompleteMemberAction(
  values: RegisterCompleteMemberValues
): Promise<CompleteRegistrationResult> {
  const staff = await requireStaff();
  const parsed = registerCompleteMemberSchema.safeParse(values);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid registration details",
    };
  }

  const v = parsed.data;
  const supabase = await createClient();
  const isOwner = staff.role === USER_ROLES.OWNER;

  const { data, error } = await supabase.rpc("register_member_complete", {
    p_full_name: v.full_name,
    p_phone: v.phone,
    p_email: v.email || null,
    p_gender: v.gender && v.gender !== "none" ? v.gender : null,
    p_joining_date: v.joining_date,
    p_notes: v.notes || null,
    p_plan_id: v.assign_membership && v.plan_id ? v.plan_id : null,
    p_start_date: v.assign_membership && v.start_date ? v.start_date : null,
    p_end_date: v.assign_membership && v.end_date ? v.end_date : null,
    p_fee_override:
      v.assign_membership && isOwner && v.fee_override !== undefined
        ? v.fee_override
        : null,
    p_amount_paid: v.assign_membership ? v.amount_paid : 0,
    p_payment_method: v.payment_method,
    p_transaction_ref: v.transaction_ref || null,
    p_idempotency_key: v.idempotency_key,
    p_whatsapp_receipt_consent: v.whatsapp_receipt_consent,
    p_whatsapp_marketing_consent: v.whatsapp_marketing_consent,
  });

  if (error) {
    if (
      error.code === "23505" ||
      error.message.toLowerCase().includes("duplicate") ||
      error.message.toLowerCase().includes("unique")
    ) {
      return {
        error: "A member with this phone number is already registered.",
      };
    }
    return { error: error.message || "Failed to complete registration." };
  }

  const result = data as {
    member_id: string;
    membership_id?: string | null;
    payment_id?: string | null;
    bill_id?: string | null;
    bill_number?: string | null;
    duplicate?: boolean;
  };

  let whatsappStatus: string | undefined;
  let whatsappError: string | undefined;

  if (result.bill_id && !result.duplicate) {
    const [, waRes] = await Promise.all([
      ensureReceiptPdfStored(result.bill_id),
      dispatchPaymentReceiptWhatsApp({ billId: result.bill_id }),
    ]);
    whatsappStatus = waRes.status;
    whatsappError = waRes.error;
  }

  revalidatePath("/members");
  revalidatePath(`/members/${result.member_id}`);
  revalidatePath("/memberships");
  revalidatePath("/payments");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  return {
    memberId: result.member_id,
    membershipId: result.membership_id ?? null,
    paymentId: result.payment_id ?? null,
    billId: result.bill_id ?? null,
    billNumber: result.bill_number ?? null,
    duplicate: result.duplicate ?? false,
    whatsappStatus,
    whatsappError,
  };
}
