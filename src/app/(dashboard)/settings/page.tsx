import { requireOwner } from "@/lib/auth/get-current-user";
import { createClient } from "@/lib/supabase/server";
import {
  SettingsClient,
  type AnnouncementHistoryItem,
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
    { data: announcementRows },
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
      .select("id, phone")
      .eq("is_archived", false)
      .eq("whatsapp_marketing_consent", true),
    supabase
      .from("whatsapp_announcements")
      .select(
        "id, title, message_body, image_url, total_eligible, created_at, recipients:whatsapp_announcement_recipients(status)"
      )
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const validPhoneIds = new Set(
    (consentedMembers ?? [])
      .filter((m) => m.phone.replace(/\D/g, "").length >= 10)
      .map((m) => m.id)
  );
  const activeWhatsAppIds = new Set(
    (activeMemberships ?? [])
      .map((ms) => ms.member_id)
      .filter((id) => validPhoneIds.has(id))
  );

  const announcements: AnnouncementHistoryItem[] = (announcementRows ?? []).map(
    (a) => {
      const rec = Array.isArray(a.recipients) ? a.recipients : [];
      const counts = {
        queued: 0,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
      };
      for (const r of rec) {
        const st = (r.status ?? "").toUpperCase();
        if (st === "QUEUED") counts.queued += 1;
        else if (st === "SENT") counts.sent += 1;
        else if (st === "DELIVERED") counts.delivered += 1;
        else if (st === "READ") counts.read += 1;
        else if (st === "FAILED") counts.failed += 1;
      }
      return {
        id: a.id,
        title: a.title,
        message_body: a.message_body,
        image_url: a.image_url,
        total_eligible: a.total_eligible,
        created_at: a.created_at,
        counts,
      };
    }
  );

  return (
    <SettingsClient
      settings={settings as GymSettingsRow}
      trainers={(trainers ?? []) as Profile[]}
      owner={owner}
      activeWhatsAppCount={activeWhatsAppIds.size}
      announcements={announcements}
    />
  );
}
