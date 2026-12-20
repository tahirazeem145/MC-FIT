"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/constants";

const loginSchema = z.object({
  identifier: z.string().trim().min(2, "Enter your email, name, or phone"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  selectedTab: z.enum(["owner", "trainer"]),
});

export interface LoginResult {
  error?: string;
}

export async function loginAction(
  values: z.infer<typeof loginSchema>
): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credentials" };
  }

  const { identifier, password, selectedTab } = parsed.data;
  const admin = createAdminClient();

  const normalizedPhone = identifier.replace(/\D/g, "");
  const cleanIdentifier = identifier.trim();

  // Resolve email from profiles by email, username, phone, or full_name (for Trainers)
  let query = admin
    .from("profiles")
    .select("id, email, role, is_active, full_name");

  if (cleanIdentifier.includes("@")) {
    query = query.ilike("email", cleanIdentifier);
  } else if (normalizedPhone.length === 10) {
    query = query.or(
      `phone.eq.${normalizedPhone},username.ilike.${cleanIdentifier},full_name.ilike.${cleanIdentifier}`
    );
  } else {
    query = query.or(
      `username.ilike.${cleanIdentifier},full_name.ilike.${cleanIdentifier}`
    );
  }

  const { data: matches, error: lookupError } = await query;

  if (lookupError) {
    return { error: "Unable to verify account right now. Please try again." };
  }

  if (!matches || matches.length === 0) {
    return { error: "Invalid login credentials." };
  }

  if (matches.length > 1) {
    return {
      error:
        "Multiple staff members share that name. Please sign in with your username, phone, or email.",
    };
  }

  const profile = matches[0];

  if (!profile.is_active) {
    return {
      error: "Your account has been deactivated. Please contact the Gym Owner.",
    };
  }

  if (profile.role !== (selectedTab as UserRole)) {
    return {
      error:
        profile.role === "owner"
          ? "This is an Owner account. Please switch to the Owner / Admin tab."
          : "This is a Trainer account. Please switch to the Trainer tab.",
    };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: profile.email,
    password,
  });

  if (signInError) {
    return { error: "Invalid login credentials." };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function forgotPasswordAction(email: string) {
  const parsed = z.string().trim().email("Enter a valid email address").safeParse(email);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid email" };
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${appUrl}/login`,
  });

  if (error) {
    return { error: "Could not send reset email. Please verify the address." };
  }

  return {
    success:
      "If an account exists for this email, a password reset link has been sent.",
  };
}
