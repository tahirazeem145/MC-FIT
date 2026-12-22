"use server";

import { revalidatePath } from "next/cache";
import { addDays, format, parseISO } from "date-fns";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner } from "@/lib/auth/get-current-user";
import { formatDisplayDate } from "@/lib/utils/format";
import {
  isWhatsAppCloudConfigured,
  sendWhatsAppHolidayMessage,
} from "@/lib/whatsapp/cloud-api";

const gymSettingsSchema = z.object({
  gym_name: z.string().trim().min(2).max(100),
  address: z.string().trim().min(2).max(250),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  upi_id: z.string().trim().max(100).optional().or(z.literal("")),
  expiry_warning_days: z.coerce.number().int().min(1).max(30),
  payment_grace_days: z.coerce.number().int().min(0).max(60),
  auto_reminders_enabled: z.boolean(),
});

export async function updateGymSettingsAction(
  values: z.infer<typeof gymSettingsSchema>
) {
  const owner = await requireOwner();
  const parsed = gymSettingsSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid gym settings",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("gym_settings")
    .update({
      gym_name: parsed.data.gym_name,
      address: parsed.data.address,
      phone: parsed.data.phone ?? "",
      email: parsed.data.email ?? "",
      upi_id: parsed.data.upi_id || null,
      expiry_warning_days: parsed.data.expiry_warning_days,
      payment_grace_days: parsed.data.payment_grace_days,
      auto_reminders_enabled: parsed.data.auto_reminders_enabled,
    })
    .eq("id", 1);

  if (error) {
    return { error: "Failed to save gym settings." };
  }

  await supabase.from("audit_logs").insert({
    user_id: owner.id,
    action: "settings.updated",
    entity_type: "gym_settings",
    details: { gym_name: parsed.data.gym_name, upi_id: parsed.data.upi_id },
  });

  revalidatePath("/settings");
  revalidatePath("/payments");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function uploadGymAssetAction(formData: FormData) {
  const owner = await requireOwner();
  const file = formData.get("file") as File | null;
  const assetType = formData.get("assetType") as "logo" | "upi_qr" | null;

  if (!file || !assetType || !["logo", "upi_qr"].includes(assetType)) {
    return { error: "Invalid file upload request." };
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return { error: "Only PNG, JPG, and WebP images are allowed." };
  }

  if (file.size > 2 * 1024 * 1024) {
    return { error: "File size must be under 2 MB." };
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${assetType}-${Date.now()}.${ext}`;
  const admin = createAdminClient();

  const { error: uploadErr } = await admin.storage
    .from("gym-assets")
    .upload(path, file, { contentType: file.type, upsert: true });

  if (uploadErr) {
    return { error: "Failed to upload image to storage." };
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("gym-assets").getPublicUrl(path);

  const column = assetType === "logo" ? "logo_url" : "upi_qr_url";
  const { error: updateErr } = await admin
    .from("gym_settings")
    .update({ [column]: publicUrl })
    .eq("id", 1);

  if (updateErr) {
    return { error: "Uploaded image, but failed to update settings." };
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "settings.asset_uploaded",
    entity_type: "gym_settings",
    details: { assetType, publicUrl },
  });

  revalidatePath("/settings");
  revalidatePath("/payments");
  return { url: publicUrl };
}

const createTrainerSchema = z.object({
  full_name: z.string().trim().min(2, "Trainer name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function createTrainerAction(
  values: z.infer<typeof createTrainerSchema>
) {
  const owner = await requireOwner();
  const parsed = createTrainerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid trainer details",
    };
  }

  const admin = createAdminClient();

  // Enforce unique trainer full_name so Name + Password login is unambiguous
  const { data: nameMatches } = await admin
    .from("profiles")
    .select("id")
    .ilike("full_name", parsed.data.full_name);

  if (nameMatches && nameMatches.length > 0) {
    return {
      error:
        "A staff member with this exact name already exists. Please use a unique name.",
    };
  }

  const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });

  if (authErr || !authUser.user) {
    return {
      error:
        authErr?.message ??
        "Could not create Trainer account (email may already exist).",
    };
  }

  const username = parsed.data.full_name.toLowerCase().replace(/\s+/g, ".");
  const { error: profileErr } = await admin.from("profiles").insert({
    id: authUser.user.id,
    full_name: parsed.data.full_name,
    username,
    phone: parsed.data.phone,
    email: parsed.data.email,
    role: "trainer",
    is_active: true,
  });

  if (profileErr) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    return {
      error: "Phone or email already registered to another staff account.",
    };
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "trainer.created",
    entity_type: "profile",
    entity_id: authUser.user.id,
    details: { full_name: parsed.data.full_name, phone: parsed.data.phone },
  });

  revalidatePath("/settings");
  return { trainerId: authUser.user.id };
}

export async function toggleTrainerActiveAction(
  trainerId: string,
  isActive: boolean
) {
  const owner = await requireOwner();
  if (trainerId === owner.id) {
    return { error: "You cannot deactivate your own Owner account." };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", trainerId)
    .eq("role", "trainer");

  if (error) {
    return { error: "Failed to update trainer status." };
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: isActive ? "trainer.activated" : "trainer.deactivated",
    entity_type: "profile",
    entity_id: trainerId,
    details: { is_active: isActive },
  });

  revalidatePath("/settings");
  return { success: true };
}

export async function changeOwnerPasswordAction(newPassword: string) {
  const owner = await requireOwner();
  if (!newPassword || newPassword.length < 6) {
    return { error: "New password must be at least 6 characters." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(owner.id, {
    password: newPassword,
  });

  if (error) {
    return { error: "Failed to update Owner password." };
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "owner.password_changed",
    entity_type: "profile",
    entity_id: owner.id,
  });

  return { success: true };
}

const holidayAnnouncementSchema = z.object({
  days: z.coerce.number().int().min(1, "Enter at least 1 holiday day").max(60, "Maximum 60 days"),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
  reason: z.string().trim().max(150).optional().or(z.literal("")),
});

export interface HolidayAnnouncementResult {
  error?: string;
  totalActiveUsers?: number;
  sentCount?: number;
  queuedCount?: number;
  failedCount?: number;
  configured?: boolean;
}

export async function sendHolidayAnnouncementAction(
  values: z.infer<typeof holidayAnnouncementSchema>
): Promise<HolidayAnnouncementResult> {
  const owner = await requireOwner();
  const parsed = holidayAnnouncementSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid holiday details",
    };
  }

  const admin = createAdminClient();
  const { days, start_date: startDate, reason } = parsed.data;
  const reopenDate = format(addDays(parseISO(startDate), days), "yyyy-MM-dd");
  const startDisplay = formatDisplayDate(startDate);
  const reopenDisplay = formatDisplayDate(reopenDate);

  const [{ data: settings }, { data: activeMemberships }, { data: members }] =
    await Promise.all([
      admin.from("gym_settings").select("gym_name").eq("id", 1).single(),
      admin
        .from("membership_financials")
        .select("id, member_id, membership_status")
        .in("membership_status", ["active", "expiring_soon"]),
      admin
        .from("members")
        .select("id, full_name, phone, is_archived, whatsapp_marketing_consent")
        .eq("is_archived", false)
        .eq("whatsapp_marketing_consent", true),
    ]);

  const gymName = settings?.gym_name ?? "MC FIT TRICHY";
  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));

  // Deduplicate by member_id so each active member receives one message
  const targets = new Map<
    string,
    { memberId: string; membershipId: string; fullName: string; phone: string }
  >();
  for (const ms of activeMemberships ?? []) {
    const member = memberMap.get(ms.member_id);
    if (!member || targets.has(member.id)) continue;
    targets.set(member.id, {
      memberId: member.id,
      membershipId: ms.id,
      fullName: member.full_name,
      phone: member.phone,
    });
  }

  const targetList = Array.from(targets.values());
  if (targetList.length === 0) {
    return {
      error: "No active WhatsApp-consented members found.",
    };
  }

  const configured = isWhatsAppCloudConfigured();
  let sentCount = 0;
  let queuedCount = 0;
  let failedCount = 0;

  const reminderRows: Array<{
    member_id: string;
    membership_id: string;
    reminder_type: "custom";
    channel: "whatsapp_api";
    message_body: string;
    delivery_status: "sent" | "queued" | "failed";
    sent_by: string;
  }> = [];

  for (const target of targetList) {
    const daysText = `${days} ${days === 1 ? "day" : "days"}`;
    const messageBody = [
      `Hi ${target.fullName},`,
      ``,
      `*${gymName} — Holiday Announcement*`,
      reason ? `Occasion: ${reason}` : null,
      `The gym will be closed for *${daysText}* starting *${startDisplay}*.`,
      `We will reopen on *${reopenDisplay}*.`,
      ``,
      `Thank you for training with ${gymName}!`,
    ]
      .filter((line): line is string => line !== null)
      .join("\n");

    if (!configured) {
      queuedCount += 1;
      reminderRows.push({
        member_id: target.memberId,
        membership_id: target.membershipId,
        reminder_type: "custom",
        channel: "whatsapp_api",
        message_body: messageBody,
        delivery_status: "queued",
        sent_by: owner.id,
      });
      continue;
    }

    const res = await sendWhatsAppHolidayMessage({
      toPhone: target.phone,
      memberName: target.fullName,
      daysCount: days,
      startDateDisplay: startDisplay,
      reopenDateDisplay: reopenDisplay,
      reason: reason ?? "",
      messageBody,
    });

    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
    }

    reminderRows.push({
      member_id: target.memberId,
      membership_id: target.membershipId,
      reminder_type: "custom",
      channel: "whatsapp_api",
      message_body: messageBody,
      delivery_status: res.ok ? "sent" : "failed",
      sent_by: owner.id,
    });
  }

  if (reminderRows.length > 0) {
    await admin.from("reminders").insert(reminderRows);
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "holiday.announced",
    entity_type: "gym_settings",
    details: {
      days,
      start_date: startDate,
      reopen_date: reopenDate,
      reason: reason || null,
      total_active_users: targetList.length,
      sent_count: sentCount,
      queued_count: queuedCount,
      failed_count: failedCount,
    },
  });

  revalidatePath("/reminders");
  revalidatePath("/settings");

  return {
    totalActiveUsers: targetList.length,
    sentCount,
    queuedCount,
    failedCount,
    configured,
  };
}
