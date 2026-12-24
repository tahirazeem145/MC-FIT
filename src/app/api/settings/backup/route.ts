import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth/get-current-user";
import { USER_ROLES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTodayIST } from "@/lib/utils/format";

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== USER_ROLES.OWNER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [
    gymSettings,
    membershipPlans,
    members,
    memberships,
    payments,
    bills,
    paymentAdjustments,
    reminders,
    whatsappMessages,
  ] = await Promise.all([
    admin.from("gym_settings").select("*"),
    admin.from("membership_plans").select("*"),
    admin.from("members").select("*"),
    admin.from("memberships").select("*"),
    admin.from("payments").select("*"),
    admin.from("bills").select("*"),
    admin.from("payment_adjustments").select("*"),
    admin.from("reminders").select("*"),
    admin.from("whatsapp_messages").select("*"),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    exported_by: staff.full_name,
    tables: {
      gym_settings: gymSettings.data ?? [],
      membership_plans: membershipPlans.data ?? [],
      members: members.data ?? [],
      memberships: memberships.data ?? [],
      payments: payments.data ?? [],
      bills: bills.data ?? [],
      payment_adjustments: paymentAdjustments.data ?? [],
      reminders: reminders.data ?? [],
      whatsapp_messages: whatsappMessages.data ?? [],
    },
  };

  const today = getTodayIST();
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mcfit-backup-${today}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
