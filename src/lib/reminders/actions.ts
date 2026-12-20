"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/get-current-user";

const logReminderSchema = z.object({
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

export async function logManualReminderAction(
  values: z.infer<typeof logReminderSchema>
) {
  const staff = await requireStaff();
  const parsed = logReminderSchema.safeParse(values);
  if (!parsed.success) {
    return { error: "Invalid reminder data." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("reminders").insert({
    member_id: parsed.data.member_id,
    membership_id: parsed.data.membership_id ?? null,
    reminder_type: parsed.data.reminder_type,
    channel: "whatsapp_manual",
    message_body: parsed.data.message_body,
    delivery_status: "opened",
    sent_by: staff.id,
  });

  if (error) {
    return { error: "Failed to log reminder." };
  }

  revalidatePath("/reminders");
  return { success: true };
}
