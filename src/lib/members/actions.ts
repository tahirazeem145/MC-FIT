"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/get-current-user";
import { memberFormSchema, type MemberFormValues } from "@/lib/members/schemas";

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
