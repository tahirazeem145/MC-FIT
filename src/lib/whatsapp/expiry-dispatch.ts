import { createAdminClient } from "@/lib/supabase/admin";
import { formatDisplayDate } from "@/lib/utils/format";
import {
  checkWhatsAppTemplateApproved,
  isWhatsAppCloudConfigured,
  normalizeWhatsAppDigits,
  sendExpiryTemplateMessage,
} from "@/lib/whatsapp/cloud-api";
import { resolveExpiryTemplateConfig } from "@/lib/whatsapp/templates";

export interface DispatchExpiryResult {
  status: "sent" | "queued" | "failed" | "skipped";
  messageId?: string;
  error?: string;
}

/**
 * Safely dispatches (or retries) a single expiry reminder via Meta WhatsApp Cloud API.
 * - Never sends if the reminder is already sent/delivered/read/cancelled.
 * - Never sends if WHATSAPP_EXPIRY_TEMPLATE_NAME is missing or not APPROVED in Meta.
 */
export async function dispatchExpiryReminderWhatsApp(params: {
  reminderId: string;
  isRetry?: boolean;
  precheckedApproval?: { approved: boolean; reason?: string };
}): Promise<DispatchExpiryResult> {
  const admin = createAdminClient();

  const { data: reminder } = await admin
    .from("reminders")
    .select(
      "id, member_id, membership_id, reminder_type, delivery_status, attempt_count, wa_message_id, member:members(full_name, phone, is_archived, whatsapp_marketing_consent), membership:memberships(plan_name_snapshot, end_date)"
    )
    .eq("id", params.reminderId)
    .single();

  if (!reminder) {
    return { status: "skipped", error: "Reminder not found." };
  }

  if (reminder.delivery_status === "cancelled") {
    return { status: "skipped", error: "Reminder was cancelled after renewal." };
  }

  if (
    ["sent", "delivered", "read"].includes(reminder.delivery_status) &&
    !params.isRetry
  ) {
    return {
      status: "skipped",
      messageId: reminder.wa_message_id ?? undefined,
    };
  }

  // Prevent duplicate successful delivery even on retry
  if (["sent", "delivered", "read"].includes(reminder.delivery_status)) {
    return {
      status: "skipped",
      messageId: reminder.wa_message_id ?? undefined,
      error: "Already sent successfully.",
    };
  }

  const memberObj = Array.isArray(reminder.member)
    ? reminder.member[0]
    : reminder.member;
  const msObj = Array.isArray(reminder.membership)
    ? reminder.membership[0]
    : reminder.membership;

  if (
    !memberObj ||
    memberObj.is_archived ||
    memberObj.whatsapp_marketing_consent === false
  ) {
    await admin
      .from("reminders")
      .update({
        delivery_status: "cancelled",
        error_message: "Member archived or opted out of WhatsApp reminders.",
      })
      .eq("id", reminder.id);
    return { status: "skipped", error: "Member archived or opted out." };
  }

  const phoneDigits = normalizeWhatsAppDigits(memberObj.phone);
  if (!phoneDigits || phoneDigits.length < 10) {
    await admin
      .from("reminders")
      .update({
        delivery_status: "failed",
        error_message: "Invalid member phone number.",
      })
      .eq("id", reminder.id);
    return { status: "failed", error: "Invalid member phone number." };
  }

  const daysRemaining =
    reminder.reminder_type === "expiry_7d"
      ? 7
      : reminder.reminder_type === "expiry_3d"
        ? 3
        : 1;

  const resolved = resolveExpiryTemplateConfig({
    daysRemaining,
    dynamicTemplateName: process.env.WHATSAPP_EXPIRY_TEMPLATE_NAME,
    sevenDayTemplateName: process.env.WHATSAPP_EXPIRY_7D_TEMPLATE_NAME,
  });

  if (!resolved.allowed || !resolved.templateName || !isWhatsAppCloudConfigured()) {
    const msg = !isWhatsAppCloudConfigured()
      ? "WhatsApp Cloud API credentials are not configured."
      : (resolved.reason ??
        "WHATSAPP_EXPIRY_TEMPLATE_NAME is not configured; queued safely without sending.");
    await admin
      .from("reminders")
      .update({
        delivery_status: "queued",
        error_message: msg,
      })
      .eq("id", reminder.id);
    return { status: "queued", error: msg };
  }

  const templateName = resolved.templateName;

  const approval =
    params.precheckedApproval ??
    (await checkWhatsAppTemplateApproved(templateName));

  if (!approval.approved) {
    const msg =
      approval.reason ??
      `Template "${templateName}" is not APPROVED yet; queued safely.`;
    await admin
      .from("reminders")
      .update({
        delivery_status: "queued",
        template_name: templateName,
        error_message: msg,
      })
      .eq("id", reminder.id);
    return { status: "queued", error: msg };
  }

  const sendRes = await sendExpiryTemplateMessage({
    toPhone: phoneDigits,
    memberName: memberObj.full_name,
    planName: msObj?.plan_name_snapshot ?? "Membership",
    endDateDisplay: msObj?.end_date ? formatDisplayDate(msObj.end_date) : "",
    daysRemaining,
    templateName,
    mode: resolved.mode === "fixed_7d_2var" ? "fixed_7d_2var" : "dynamic_3var",
  });

  const nextAttempt = (reminder.attempt_count ?? 0) + 1;

  if (!sendRes.ok) {
    await admin
      .from("reminders")
      .update({
        delivery_status: "failed",
        template_name: templateName,
        error_message: sendRes.error ?? "WhatsApp expiry send failed.",
        attempt_count: nextAttempt,
      })
      .eq("id", reminder.id);
    return { status: "failed", error: sendRes.error };
  }

  await admin
    .from("reminders")
    .update({
      delivery_status: "sent",
      template_name: templateName,
      wa_message_id: sendRes.messageId ?? null,
      error_message: null,
      attempt_count: nextAttempt,
      sent_at: new Date().toISOString(),
    })
    .eq("id", reminder.id);

  return { status: "sent", messageId: sendRes.messageId };
}
