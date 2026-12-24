"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireOwner, requireStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import {
  assignMembershipSchema,
  membershipPlanSchema,
  type AssignMembershipValues,
  type MembershipPlanFormValues,
} from "@/lib/memberships/schemas";

export async function createPlanAction(values: MembershipPlanFormValues) {
  const owner = await requireOwner();
  const parsed = membershipPlanSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid plan details" };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    duration_months:
      parsed.data.duration_type === "months" ? parsed.data.duration_value : null,
    duration_days:
      parsed.data.duration_type === "days" ? parsed.data.duration_value : null,
    price: parsed.data.price,
    description: parsed.data.description || null,
    is_active: true,
  };

  const { data, error } = await supabase
    .from("membership_plans")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "A membership plan with this name already exists." };
    }
    return { error: "Failed to create membership plan." };
  }

  await supabase.from("audit_logs").insert({
    user_id: owner.id,
    action: "plan.created",
    entity_type: "membership_plan",
    entity_id: data.id,
    details: { name: payload.name, price: payload.price },
  });

  revalidatePath("/memberships");
  revalidatePath("/settings");
  return { planId: data.id };
}

export async function updatePlanAction(
  planId: string,
  values: MembershipPlanFormValues
) {
  const owner = await requireOwner();
  const parsed = membershipPlanSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid plan details" };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    duration_months:
      parsed.data.duration_type === "months" ? parsed.data.duration_value : null,
    duration_days:
      parsed.data.duration_type === "days" ? parsed.data.duration_value : null,
    price: parsed.data.price,
    description: parsed.data.description || null,
  };

  const { error } = await supabase
    .from("membership_plans")
    .update(payload)
    .eq("id", planId);

  if (error) {
    if (error.code === "23505") {
      return { error: "Another plan already uses this name." };
    }
    return { error: "Failed to update membership plan." };
  }

  await supabase.from("audit_logs").insert({
    user_id: owner.id,
    action: "plan.updated",
    entity_type: "membership_plan",
    entity_id: planId,
    details: { name: payload.name, price: payload.price },
  });

  revalidatePath("/memberships");
  revalidatePath("/settings");
  return { planId };
}

export async function togglePlanActiveAction(
  planId: string,
  isActive: boolean
) {
  const owner = await requireOwner();
  const supabase = await createClient();

  const { error } = await supabase
    .from("membership_plans")
    .update({ is_active: isActive })
    .eq("id", planId);

  if (error) {
    return { error: "Failed to update plan status." };
  }

  await supabase.from("audit_logs").insert({
    user_id: owner.id,
    action: isActive ? "plan.activated" : "plan.deactivated",
    entity_type: "membership_plan",
    entity_id: planId,
    details: { is_active: isActive },
  });

  revalidatePath("/memberships");
  revalidatePath("/settings");
  return { planId };
}

export async function assignMembershipAction(values: AssignMembershipValues) {
  const staff = await requireStaff();
  const parsed = assignMembershipSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid membership details",
    };
  }

  const supabase = await createClient();
  const { data: plan, error: planErr } = await supabase
    .from("membership_plans")
    .select("*")
    .eq("id", parsed.data.plan_id)
    .single();

  if (planErr || !plan) {
    return { error: "Selected membership plan not found." };
  }

  if (!plan.is_active) {
    return { error: "Selected membership plan is currently inactive." };
  }

  // Only Owner can override fee; Trainers always use the plan's configured price.
  const finalFee =
    staff.role === USER_ROLES.OWNER &&
    parsed.data.fee_override !== undefined &&
    !Number.isNaN(parsed.data.fee_override)
      ? parsed.data.fee_override
      : Number(plan.price);

  const isRenewal = Boolean(parsed.data.renewed_from_id);

  const { data: created, error: insertErr } = await supabase
    .from("memberships")
    .insert({
      member_id: parsed.data.member_id,
      plan_id: plan.id,
      renewed_from_id: parsed.data.renewed_from_id ?? null,
      plan_name_snapshot: plan.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      fee_amount: finalFee,
      payment_due_date: parsed.data.payment_due_date || null,
      notes: parsed.data.notes || null,
      created_by: staff.id,
    })
    .select("id")
    .single();

  if (insertErr || !created) {
    return { error: "Failed to save membership. Please check dates and try again." };
  }

  // Cancel any pending/prepared/queued expiry reminders for this member's older memberships
  await supabase
    .from("reminders")
    .update({
      delivery_status: "cancelled",
      error_message: "Cancelled automatically because member renewed.",
    })
    .eq("member_id", parsed.data.member_id)
    .neq("membership_id", created.id)
    .in("reminder_type", ["expiry_7d", "expiry_3d", "expiry_tomorrow", "expired"])
    .in("delivery_status", ["pending", "prepared", "queued"]);

  await supabase.from("audit_logs").insert({
    user_id: staff.id,
    action: isRenewal ? "membership.renewed" : "membership.created",
    entity_type: "membership",
    entity_id: created.id,
    details: {
      member_id: parsed.data.member_id,
      plan_name: plan.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      fee_amount: finalFee,
      renewed_from_id: parsed.data.renewed_from_id ?? null,
    },
  });

  revalidatePath("/memberships");
  revalidatePath(`/members/${parsed.data.member_id}`);
  revalidatePath("/members");
  revalidatePath("/dashboard");

  return { membershipId: created.id };
}
