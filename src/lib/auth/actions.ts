"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  consumeAuthRateLimit,
  resetAuthRateLimit,
} from "@/lib/security/rate-limit";
import {
  GENERIC_LOGIN_ERROR,
  GENERIC_RESET_SUCCESS,
  resolveLoginRateLimitTarget,
} from "@/lib/auth/login-rate-limit-key";
import type { UserRole } from "@/lib/constants";

const loginSchema = z.object({
  identifier: z.string().trim().optional(),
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
    return { error: parsed.error.issues[0]?.message ?? GENERIC_LOGIN_ERROR };
  }

  const { identifier, password, selectedTab } = parsed.data;
  const admin = createAdminClient();

  let targetProfileId: string | null = null;
  let targetEmail: string | null = null;
  let targetRole: UserRole | null = null;
  let isActive = false;

  if (selectedTab === "owner") {
    // Owner logs in with password only; resolve the active Owner account on the server.
    const { data: ownerProfile, error: ownerErr } = await admin
      .from("profiles")
      .select("id, email, role, is_active")
      .eq("role", "owner")
      .eq("is_active", true)
      .limit(1)
      .single();

    if (!ownerErr && ownerProfile) {
      targetProfileId = ownerProfile.id;
      targetEmail = ownerProfile.email;
      targetRole = ownerProfile.role as UserRole;
      isActive = ownerProfile.is_active;
    }
  } else {
    const cleanIdentifier = (identifier ?? "").trim();
    const safeFilterToken = cleanIdentifier.replace(/[,()*"\\]/g, "").trim();

    if (cleanIdentifier.length >= 2 && safeFilterToken.length >= 2) {
      const normalizedPhone = cleanIdentifier.replace(/\D/g, "");
      let query = admin
        .from("profiles")
        .select("id, email, role, is_active, full_name");

      if (cleanIdentifier.includes("@")) {
        query = query.ilike("email", cleanIdentifier);
      } else if (normalizedPhone.length === 10) {
        query = query.or(
          `phone.eq.${normalizedPhone},username.ilike.${safeFilterToken},full_name.ilike.${safeFilterToken}`
        );
      } else {
        query = query.or(
          `username.ilike.${safeFilterToken},full_name.ilike.${safeFilterToken}`
        );
      }

      const { data: matches, error: lookupError } = await query;

      if (!lookupError && matches && matches.length === 1) {
        targetProfileId = matches[0].id;
        targetEmail = matches[0].email;
        targetRole = matches[0].role as UserRole;
        isActive = matches[0].is_active;
      }
    }
  }

  const rateLimitTarget = resolveLoginRateLimitTarget({
    selectedTab,
    resolvedProfileId: targetProfileId,
    rawIdentifier: identifier,
  });

  const limitCheck = await consumeAuthRateLimit({
    scope: "login",
    targetIdentifier: rateLimitTarget,
  });
  if (!limitCheck.allowed) {
    return {
      error: limitCheck.error ?? "Too many login attempts. Please try again later.",
    };
  }

  if (!targetEmail || !isActive || targetRole !== (selectedTab as UserRole)) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: targetEmail,
    password,
  });

  if (signInError) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  await resetAuthRateLimit({
    scope: "login",
    targetIdentifier: rateLimitTarget,
  });

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function forgotPasswordAction(email: string) {
  const parsed = z
    .string()
    .trim()
    .email("Enter a valid email address")
    .safeParse(email);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid email" };
  }

  const limitCheck = await consumeAuthRateLimit({
    scope: "reset",
    targetIdentifier: parsed.data,
  });
  if (!limitCheck.allowed) {
    return { error: limitCheck.error ?? "Too many reset requests. Please try again later." };
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";

  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${appUrl}/login`,
  });

  return {
    success: GENERIC_RESET_SUCCESS,
  };
}
