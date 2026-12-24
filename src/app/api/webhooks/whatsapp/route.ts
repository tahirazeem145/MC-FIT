import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Meta WhatsApp Webhook Verification (GET)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expectedToken && token === expectedToken) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) {
    // Reject unsigned webhooks if app secret is not configured
    return false;
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected = `sha256=${crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex")}`;

  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

interface MetaStatusItem {
  id?: string;
  status?: "sent" | "delivered" | "read" | "failed";
  errors?: Array<{ message?: string; title?: string }>;
}

/**
 * Meta WhatsApp Webhook Status Updates (POST)
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    entry?: Array<{
      changes?: Array<{
        value?: {
          statuses?: MetaStatusItem[];
        };
      }>;
    }>;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const st of change.value?.statuses ?? []) {
        if (!st.id || !st.status) continue;
        const mappedStatus = st.status.toUpperCase();
        if (!["SENT", "DELIVERED", "READ", "FAILED"].includes(mappedStatus)) {
          continue;
        }

        const updateFields: Record<string, unknown> = {
          status: mappedStatus,
          updated_at: nowIso,
        };

        if (mappedStatus === "DELIVERED") {
          updateFields.delivered_at = nowIso;
        } else if (mappedStatus === "READ") {
          updateFields.read_at = nowIso;
        } else if (mappedStatus === "FAILED") {
          updateFields.error_message =
            st.errors?.[0]?.message ??
            st.errors?.[0]?.title ??
            "Delivery failed at WhatsApp.";
        }

        const lowerStatus = mappedStatus.toLowerCase();
        const reminderFields: Record<string, unknown> = {
          delivery_status: lowerStatus,
        };
        if (mappedStatus === "DELIVERED") {
          reminderFields.delivered_at = nowIso;
        } else if (mappedStatus === "READ") {
          reminderFields.read_at = nowIso;
        } else if (mappedStatus === "FAILED") {
          reminderFields.error_message = updateFields.error_message;
        }

        await Promise.all([
          admin
            .from("whatsapp_messages")
            .update(updateFields)
            .eq("wa_message_id", st.id),
          admin
            .from("whatsapp_announcement_recipients")
            .update(updateFields)
            .eq("wa_message_id", st.id),
          admin
            .from("reminders")
            .update(reminderFields)
            .eq("wa_message_id", st.id),
        ]);
      }
    }
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
