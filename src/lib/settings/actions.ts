"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner } from "@/lib/auth/get-current-user";
import {
  checkWhatsAppTemplateApproved,
  isWhatsAppCloudConfigured,
  normalizeWhatsAppDigits,
  sendWhatsAppAnnouncementMessage,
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
  remind_7d_enabled: z.boolean().default(true),
  remind_3d_enabled: z.boolean().default(true),
  remind_1d_enabled: z.boolean().default(false),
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
      remind_7d_enabled: parsed.data.remind_7d_enabled,
      remind_3d_enabled: parsed.data.remind_3d_enabled,
      remind_1d_enabled: parsed.data.remind_1d_enabled,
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

export async function uploadAnnouncementImageAction(formData: FormData) {
  const owner = await requireOwner();
  const file = formData.get("file") as File | null;

  if (!file) {
    return { error: "Please select an image file." };
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return { error: "Only JPG, JPEG, PNG, and WebP images are allowed." };
  }

  if (file.size > 5 * 1024 * 1024) {
    return { error: "Announcement image must be under 5 MB." };
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : "jpg";
  const storagePath = `announcements/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const admin = createAdminClient();

  const { error: uploadErr } = await admin.storage
    .from("gym-assets")
    .upload(storagePath, file, { contentType: file.type, upsert: false });

  if (uploadErr) {
    return { error: "Failed to upload announcement image to storage." };
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("gym-assets").getPublicUrl(storagePath);

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "announcement.image_uploaded",
    entity_type: "gym_settings",
    details: { storagePath, publicUrl },
  });

  return { url: publicUrl, storagePath };
}

const generalAnnouncementSchema = z.object({
  title: z.string().trim().min(2, "Announcement title is required").max(120),
  message_body: z
    .string()
    .trim()
    .min(5, "Announcement message must be at least 5 characters")
    .max(2000),
  image_url: z.string().url().optional().nullable().or(z.literal("")),
  image_storage_path: z.string().optional().nullable().or(z.literal("")),
  selected_member_ids: z
    .array(z.string().uuid())
    .min(1, "Select at least one eligible recipient before sending.")
    .optional(),
});

export interface AnnouncementDeliverySummary {
  error?: string;
  warning?: string;
  announcementId?: string;
  totalEligible?: number;
  queuedCount?: number;
  sentCount?: number;
  deliveredCount?: number;
  readCount?: number;
  failedCount?: number;
  configured?: boolean;
  templateUsed?: boolean;
}

export async function sendGeneralAnnouncementAction(
  values: z.infer<typeof generalAnnouncementSchema>
): Promise<AnnouncementDeliverySummary> {
  const owner = await requireOwner();
  const parsed = generalAnnouncementSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid announcement details",
    };
  }

  const admin = createAdminClient();
  const title = parsed.data.title;
  const messageBody = parsed.data.message_body;
  const imageUrl = parsed.data.image_url || null;
  const imageStoragePath = parsed.data.image_storage_path || null;
  const selectedIds = parsed.data.selected_member_ids
    ? new Set(parsed.data.selected_member_ids)
    : null;

  const requiredTemplateEnv = imageUrl
    ? "WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME"
    : "WHATSAPP_ANNOUNCEMENT_TEMPLATE_NAME";
  const selectedTemplateName = imageUrl
    ? process.env.WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME?.trim() || null
    : process.env.WHATSAPP_ANNOUNCEMENT_TEMPLATE_NAME?.trim() || null;

  // Reject unsupported image announcements upfront instead of silently dropping the image or failing after insert.
  if (imageUrl && !selectedTemplateName) {
    return {
      error:
        "Image announcements are temporarily unavailable until an approved Meta image-header template is configured. Remove the image to send a text-only announcement.",
    };
  }

  const [{ data: activeMemberships }, { data: members }] = await Promise.all([
    admin
      .from("membership_financials")
      .select("member_id")
      .in("membership_status", ["active", "expiring_soon"]),
    admin
      .from("members")
      .select("id, full_name, phone, is_archived, whatsapp_marketing_consent")
      .eq("is_archived", false)
      .eq("whatsapp_marketing_consent", true),
  ]);

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const targets = new Map<
    string,
    { memberId: string; fullName: string; phone: string }
  >();
  const seenPhones = new Set<string>();

  for (const ms of activeMemberships ?? []) {
    if (selectedIds && !selectedIds.has(ms.member_id)) continue;
    const member = memberMap.get(ms.member_id);
    if (!member || targets.has(member.id)) continue;
    const digits = normalizeWhatsAppDigits(member.phone);
    if (!digits || digits.length < 10 || seenPhones.has(digits)) continue;
    seenPhones.add(digits);
    targets.set(member.id, {
      memberId: member.id,
      fullName: member.full_name,
      phone: digits,
    });
  }

  const targetList = Array.from(targets.values());
  if (targetList.length === 0) {
    return {
      error: selectedIds
        ? "None of the selected recipients are active with WhatsApp marketing consent and a valid phone number."
        : "No eligible active members with WhatsApp consent and valid phone numbers found.",
    };
  }

  const { data: announcement, error: annErr } = await admin
    .from("whatsapp_announcements")
    .insert({
      title,
      message_body: messageBody,
      image_url: imageUrl,
      image_storage_path: imageStoragePath,
      total_eligible: targetList.length,
      created_by: owner.id,
    })
    .select("id")
    .single();

  if (annErr || !announcement) {
    return {
      error:
        annErr?.message
          ? `Could not save announcement record: ${annErr.message}`
          : "Could not save announcement record. Ensure the whatsapp_announcements migration has been applied.",
    };
  }

  const configured = isWhatsAppCloudConfigured();
  let queuedCount = 0;
  let sentCount = 0;
  let failedCount = 0;
  let templateUsed = false;
  let firstError: string | undefined;

  const recipientRows: Array<{
    announcement_id: string;
    member_id: string;
    recipient_phone: string;
    delivery_mode: "template" | "text" | "image";
    template_name: string | null;
    wa_message_id: string | null;
    status: "QUEUED" | "SENT" | "FAILED";
    error_message: string | null;
    attempt_count: number;
    last_attempted_at: string;
  }> = [];

  const nowIso = new Date().toISOString();

  let templateApproved = false;
  let templateBlockReason: string | undefined;

  if (!configured) {
    templateBlockReason =
      "Meta WhatsApp Cloud API credentials are not configured; messages are queued.";
  } else if (!selectedTemplateName) {
    templateBlockReason = `No approved announcement template is configured (${requiredTemplateEnv}).`;
  } else {
    const approval = await checkWhatsAppTemplateApproved(selectedTemplateName);
    templateApproved = approval.approved;
    if (!approval.approved) {
      templateBlockReason =
        approval.reason ??
        `Template "${selectedTemplateName}" is not APPROVED yet; messages are queued safely.`;
    }
  }

  for (const target of targetList) {
    if (!configured || !templateApproved) {
      queuedCount += 1;
      recipientRows.push({
        announcement_id: announcement.id,
        member_id: target.memberId,
        recipient_phone: target.phone,
        delivery_mode: "template",
        template_name: selectedTemplateName,
        wa_message_id: null,
        status: "QUEUED",
        error_message:
          templateBlockReason ?? "Template not approved or not configured.",
        attempt_count: 0,
        last_attempted_at: nowIso,
      });
      continue;
    }

    const res = await sendWhatsAppAnnouncementMessage({
      toPhone: target.phone,
      memberName: target.fullName,
      title,
      messageBody,
      imageUrl,
    });

    if (res.templateUsed) templateUsed = true;

    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      if (!firstError && res.error) firstError = res.error;
    }

    recipientRows.push({
      announcement_id: announcement.id,
      member_id: target.memberId,
      recipient_phone: target.phone,
      delivery_mode: res.deliveryMode,
      template_name: res.templateName,
      wa_message_id: res.messageId ?? null,
      status: res.ok ? "SENT" : "FAILED",
      error_message: res.ok ? null : (res.error ?? "Delivery failed."),
      attempt_count: 1,
      last_attempted_at: nowIso,
    });
  }

  await admin.from("whatsapp_announcement_recipients").insert(recipientRows);

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "announcement.sent",
    entity_type: "whatsapp_announcements",
    entity_id: announcement.id,
    details: {
      title,
      has_image: Boolean(imageUrl),
      total_eligible: targetList.length,
      queued_count: queuedCount,
      sent_count: sentCount,
      failed_count: failedCount,
    },
  });

  revalidatePath("/settings");

  let warning: string | undefined = templateBlockReason;
  if (!warning && !templateUsed && failedCount > 0) {
    warning = `No approved announcement template is configured (${requiredTemplateEnv}). Meta blocks business-initiated messages outside the 24h window without an approved template.${firstError ? ` Meta says: ${firstError}` : ""}`;
  }

  return {
    announcementId: announcement.id,
    totalEligible: targetList.length,
    queuedCount,
    sentCount,
    deliveredCount: 0,
    readCount: 0,
    failedCount,
    configured,
    templateUsed,
    warning,
  };
}

export async function retryFailedAnnouncementAction(
  announcementId: string
): Promise<AnnouncementDeliverySummary> {
  const owner = await requireOwner();
  const admin = createAdminClient();

  const { data: announcement } = await admin
    .from("whatsapp_announcements")
    .select("*")
    .eq("id", announcementId)
    .single();

  if (!announcement) {
    return { error: "Announcement not found." };
  }

  if (
    announcement.image_url &&
    !process.env.WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME?.trim()
  ) {
    return {
      error:
        "Cannot retry image announcement until an approved image-header template (WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME) is configured.",
    };
  }

  const { data: failedRows } = await admin
    .from("whatsapp_announcement_recipients")
    .select("id, member_id, recipient_phone, attempt_count, member:members(full_name)")
    .eq("announcement_id", announcementId)
    .in("status", ["FAILED", "QUEUED"]);

  if (!failedRows || failedRows.length === 0) {
    return { error: "No failed or queued recipients to retry." };
  }

  let sentCount = 0;
  let failedCount = 0;
  let firstError: string | undefined;
  const nowIso = new Date().toISOString();

  for (const row of failedRows) {
    const memberObj = Array.isArray(row.member) ? row.member[0] : row.member;
    const res = await sendWhatsAppAnnouncementMessage({
      toPhone: row.recipient_phone,
      memberName: memberObj?.full_name ?? "Member",
      title: announcement.title,
      messageBody: announcement.message_body,
      imageUrl: announcement.image_url,
    });

    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      if (!firstError && res.error) firstError = res.error;
    }

    await admin
      .from("whatsapp_announcement_recipients")
      .update({
        delivery_mode: res.deliveryMode,
        template_name: res.templateName,
        wa_message_id: res.messageId ?? null,
        status: res.ok ? "SENT" : "FAILED",
        error_message: res.ok ? null : (res.error ?? "Retry failed."),
        attempt_count: (row.attempt_count ?? 0) + 1,
        last_attempted_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", row.id);
  }

  await admin.from("audit_logs").insert({
    user_id: owner.id,
    action: "announcement.retried",
    entity_type: "whatsapp_announcements",
    entity_id: announcementId,
    details: { retried: failedRows.length, sentCount, failedCount },
  });

  revalidatePath("/settings");
  return {
    announcementId,
    sentCount,
    failedCount,
    warning: firstError,
  };
}
