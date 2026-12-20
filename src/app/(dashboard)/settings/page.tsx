import { requireOwner } from "@/lib/auth/get-current-user";
import { createClient } from "@/lib/supabase/server";
import {
  SettingsClient,
  type GymSettingsRow,
} from "@/components/settings/settings-client";
import type { Profile } from "@/types/database";

export default async function SettingsPage() {
  const owner = await requireOwner();
  const supabase = await createClient();

  const [{ data: settings }, { data: trainers }] = await Promise.all([
    supabase.from("gym_settings").select("*").eq("id", 1).single(),
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "trainer")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <SettingsClient
      settings={settings as GymSettingsRow}
      trainers={(trainers ?? []) as Profile[]}
      owner={owner}
    />
  );
}
