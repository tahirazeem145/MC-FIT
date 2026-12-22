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

  const [
    { data: settings },
    { data: trainers },
    { data: activeMemberships },
    { data: consentedMembers },
  ] = await Promise.all([
    supabase.from("gym_settings").select("*").eq("id", 1).single(),
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "trainer")
      .order("created_at", { ascending: false }),
    supabase
      .from("membership_financials")
      .select("member_id")
      .in("membership_status", ["active", "expiring_soon"]),
    supabase
      .from("members")
      .select("id")
      .eq("is_archived", false)
      .eq("whatsapp_marketing_consent", true),
  ]);

  const consentedSet = new Set((consentedMembers ?? []).map((m) => m.id));
  const activeWhatsAppIds = new Set(
    (activeMemberships ?? [])
      .map((ms) => ms.member_id)
      .filter((id) => consentedSet.has(id))
  );

  return (
    <SettingsClient
      settings={settings as GymSettingsRow}
      trainers={(trainers ?? []) as Profile[]}
      owner={owner}
      activeWhatsAppCount={activeWhatsAppIds.size}
    />
  );
}
