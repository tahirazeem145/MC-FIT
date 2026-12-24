"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/get-current-user";
import { getTodayIST } from "@/lib/utils/format";

const logReminderSchema = z.object({
  reminder_id: z.string().uuid().optional().nullable(),
  member_id: z.string().uuid(),
  membership_id: z.string().uuid().optional().nullable(),
  reminder_type: z.enum([
    "expiry_7d",
    "expiry_3d",
    "expiry_tomorrow",
    "expired",
    "payment_due",
    "custom",
  ]),
  message_body: z.string().trim().min(3).max(1000),
});

/**
 * Logs or updates a reminder as "prepared" when staff opens WhatsApp (wa.me).
 * Never claims automated delivery.
 */
export async function logManualReminderAction(
  values: z.infer<typeof logReminderSchema>
) {
  const staff = await requireStaff();
  const parsed = logReminderSchema.safeParse(values);
  if (!parsed.success) {
    return { error: "Invalid reminder data." };
  }

  const supabase = await createClient();
  const todayIST = getTodayIST();

  if (parsed.data.reminder_id) {
    const { error } = await supabase
      .from("reminders")
      .update({
        message_body: parsed.data.message_body,
        delivery_status: "prepared",
        sent_by: staff.id,
        sent_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.reminder_id);

    if (error) {
      return { error: "Failed to update reminder." };
    }
    revalidatePath("/reminders");
    revalidatePath("/dashboard");
    return { success: true, reminderId: parsed.data.reminder_id };
  }

  // Upsert or insert for today's date to prevent duplicates
  if (parsed.data.membership_id && parsed.data.reminder_type !== "custom") {
    const { data: existing } = await supabase
      .from("reminders")
      .select("id")
      .eq("membership_id", parsed.data.membership_id)
      .eq("reminder_type", parsed.data.reminder_type)
      .eq("reminder_date", todayIST)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("reminders")
        .update({
          message_body: parsed.data.message_body,
          delivery_status: "prepared",
          sent_by: staff.id,
          sent_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (error) return { error: "Failed to update reminder." };
      revalidatePath("/reminders");
      revalidatePath("/dashboard");
      return { success: true, reminderId: existing.id };
    }
  }

  const { data: inserted, error } = await supabase
    .from("reminders")
    .insert({
      member_id: parsed.data.member_id,
      membership_id: parsed.data.membership_id ?? null,
      reminder_type: parsed.data.reminder_type,
      channel: "whatsapp_manual",
      message_body: parsed.data.message_body,
      delivery_status: "prepared",
      reminder_date: todayIST,
      sent_by: staff.id,
    })
    .select("id")
    .single();

  if (error) {
    return { error: "Failed to log reminder." };
  }

  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return { success: true, reminderId: inserted?.id };
}

/**
 * Staff explicitly confirms they sent the message in WhatsApp.
 */
export async function confirmReminderSentManuallyAction(reminderId: string) {
  const staff = await requireStaff();
  const supabase = await createClient();

  const { error } = await supabase
    .from("reminders")
    .update({
      delivery_status: "sent_manually",
      sent_by: staff.id,
      sent_at: new Date().toISOString(),
    })
    .eq("id", reminderId);

  if (error) {
    return { error: "Failed to confirm reminder." };
  }

  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Safely retries a failed or queued automated expiry reminder via Meta Cloud API.
 */
export async function retryExpiryReminderAction(reminderId: string) {
  await requireStaff();
  const { dispatchExpiryReminderWhatsApp } = await import(
    "@/lib/whatsapp/expiry-dispatch"
  );
  const res = await dispatchExpiryReminderWhatsApp({
    reminderId,
    isRetry: true,
  });
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return res;
}
