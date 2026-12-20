import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { USER_ROLES } from "@/lib/constants";
import type { Profile } from "@/types/database";

/**
 * Retrieves the currently authenticated staff profile from the database.
 * Wrapped in React.cache() so layout and page share a single request-scoped lookup.
 */
export const getCurrentStaff = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  return profile as Profile;
});

/**
 * Ensures an active Owner or Trainer is logged in, otherwise redirects to /login.
 */
export async function requireStaff(): Promise<Profile> {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/login");
  }
  return staff;
}

/**
 * Ensures the logged-in user is an active Owner, otherwise redirects to /dashboard.
 */
export async function requireOwner(): Promise<Profile> {
  const staff = await requireStaff();
  if (staff.role !== USER_ROLES.OWNER) {
    redirect("/dashboard");
  }
  return staff;
}
