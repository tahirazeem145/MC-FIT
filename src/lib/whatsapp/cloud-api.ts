export function isWhatsAppCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export interface SendWhatsAppDocumentResult {
  ok: boolean;
  configured: boolean;
  messageId?: string;
  to?: string;
  error?: string;
}

/**
 * Sends ONLY a PDF document (no text body or caption) via Meta WhatsApp Business Cloud API.
 */
export async function sendWhatsAppPdfDocument(params: {
  toPhone: string;
  pdfUrl: string;
  filename: string;
}): Promise<SendWhatsAppDocumentResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      error:
        "WhatsApp Business Cloud API credentials (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID) are not configured.",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      error: "Member phone number is invalid for WhatsApp.",
    };
  }

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "document",
        document: {
          link: params.pdfUrl,
          filename: params.filename,
        },
      }),
    }
  );

  const json = (await response.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    return {
      ok: false,
      configured: true,
      to,
      error:
        json.error?.message ??
        `WhatsApp API request failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    to,
    messageId: json.messages?.[0]?.id,
  };
}
