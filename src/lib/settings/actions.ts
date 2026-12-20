"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner } from "@/lib/auth/get-current-user";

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
