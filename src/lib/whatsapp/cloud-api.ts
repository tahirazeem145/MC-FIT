import {
  buildAnnouncementTemplatePayload,
  buildExpiryTemplatePayload,
  buildReceiptTemplatePayload,
  normalizeWhatsAppDigits,
} from "@/lib/whatsapp/templates";

export { normalizeWhatsAppDigits };

export function getWhatsAppApiVersion(): string {
  return process.env.WHATSAPP_API_VERSION?.trim() || "v27.0";
}

export function getWhatsAppTemplateName(): string | null {
  return process.env.WHATSAPP_TEMPLATE_NAME?.trim() || null;
}

export function isWhatsAppCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

export interface WhatsAppMediaUploadResult {
  ok: boolean;
  mediaId?: string;
  error?: string;
}

export interface SendWhatsAppMessageResult {
  ok: boolean;
  configured: boolean;
  deliveryMode: "template" | "document";
  templateName?: string | null;
  mediaId?: string;
  messageId?: string;
  to?: string;
  error?: string;
}

/**
 * Uploads a PDF buffer to Meta's WhatsApp Media endpoint and returns its media_id.
 */
export async function uploadWhatsAppMediaPdf(
  pdfBuffer: Uint8Array,
  filename: string
): Promise<WhatsAppMediaUploadResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      error: "WhatsApp Cloud API credentials are not configured.",
    };
  }

  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "application/pdf");
  const blob = new Blob([new Uint8Array(pdfBuffer)], {
    type: "application/pdf",
  });
  form.append("file", blob, filename);

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/media`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  const json = (await response.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!response.ok || !json.id) {
    return {
      ok: false,
      error:
        json.error?.message ??
        `WhatsApp media upload failed (${response.status}).`,
    };
  }

  return { ok: true, mediaId: json.id };
}

/**
 * Sends a WhatsApp Utility Template with a PDF document header.
 * Template body expects: {{1}} Member Name, {{2}} Amount (INR), {{3}} Bill Number.
 */
export async function sendReceiptTemplateWithMedia(params: {
  toPhone: string;
  mediaId: string;
  filename: string;
  memberName: string;
  amountPlain: string;
  billNumber: string;
  templateName: string;
}): Promise<SendWhatsAppMessageResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      deliveryMode: "template",
      templateName: params.templateName,
      error: "WhatsApp Cloud API credentials are not configured.",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      deliveryMode: "template",
      templateName: params.templateName,
      error: "Member phone number is invalid for WhatsApp.",
    };
  }

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        buildReceiptTemplatePayload({
          to,
          templateName: params.templateName,
          mediaId: params.mediaId,
          filename: params.filename,
          memberName: params.memberName,
          amountPlain: params.amountPlain,
          billNumber: params.billNumber,
        })
      ),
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
      deliveryMode: "template",
      templateName: params.templateName,
      mediaId: params.mediaId,
      to,
      error:
        json.error?.message ??
        `WhatsApp template send failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    deliveryMode: "template",
    templateName: params.templateName,
    mediaId: params.mediaId,
    to,
    messageId: json.messages?.[0]?.id,
  };
}

/**
 * Sends a free-form PDF document attachment when inside the 24h customer-service window.
 */
export async function sendReceiptDocumentWithMedia(params: {
  toPhone: string;
  mediaId: string;
  filename: string;
}): Promise<SendWhatsAppMessageResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      deliveryMode: "document",
      error: "WhatsApp Cloud API credentials are not configured.",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      deliveryMode: "document",
      error: "Member phone number is invalid for WhatsApp.",
    };
  }

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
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
          id: params.mediaId,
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
      deliveryMode: "document",
      mediaId: params.mediaId,
      to,
      error:
        json.error?.message ??
        `WhatsApp document send failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    deliveryMode: "document",
    mediaId: params.mediaId,
    to,
    messageId: json.messages?.[0]?.id,
  };
}

/**
 * Legacy URL-based PDF document helper (used if signed URL delivery is requested directly).
 */
export async function sendWhatsAppPdfDocument(params: {
  toPhone: string;
  pdfUrl: string;
  filename: string;
}): Promise<SendWhatsAppMessageResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      deliveryMode: "document",
      error:
        "WhatsApp Business Cloud API credentials (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID) are not configured.",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      deliveryMode: "document",
      error: "Member phone number is invalid for WhatsApp.",
    };
  }

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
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
      deliveryMode: "document",
      to,
      error:
        json.error?.message ??
        `WhatsApp API request failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    deliveryMode: "document",
    to,
    messageId: json.messages?.[0]?.id,
  };
}

/**
 * Sends a general gym announcement via Meta WhatsApp Cloud API.
 * Uses approved Marketing template (WHATSAPP_ANNOUNCEMENT_TEMPLATE_NAME for text-only,
 * or WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME for image-header announcements).
 * Never falls back to free-form text/image messages outside the 24h service window.
 */
export async function sendWhatsAppAnnouncementMessage(params: {
  toPhone: string;
  memberName: string;
  title: string;
  messageBody: string;
  imageUrl?: string | null;
}): Promise<{
  ok: boolean;
  configured: boolean;
  templateUsed: boolean;
  templateName: string | null;
  deliveryMode: "template";
  messageId?: string;
  error?: string;
}> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  const textTemplate = process.env.WHATSAPP_ANNOUNCEMENT_TEMPLATE_NAME?.trim() || null;
  const imageTemplate =
    process.env.WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME?.trim() || null;

  const hasImage = Boolean(params.imageUrl?.trim());
  const selectedTemplate = hasImage ? imageTemplate : textTemplate;

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      templateUsed: false,
      templateName: selectedTemplate,
      deliveryMode: "template",
      error: "WhatsApp Business Cloud API credentials are not configured.",
    };
  }

  if (!selectedTemplate) {
    return {
      ok: false,
      configured: true,
      templateUsed: false,
      templateName: null,
      deliveryMode: "template",
      error: hasImage
        ? "Image announcements require an approved image-header template (WHATSAPP_ANNOUNCEMENT_IMAGE_TEMPLATE_NAME)."
        : "Text announcements require an approved template (WHATSAPP_ANNOUNCEMENT_TEMPLATE_NAME).",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      templateUsed: false,
      templateName: selectedTemplate,
      deliveryMode: "template",
      error: "Invalid member phone number.",
    };
  }

  const payload = buildAnnouncementTemplatePayload({
    to,
    templateName: selectedTemplate,
    memberName: params.memberName,
    title: params.title,
    messageBody: params.messageBody,
    imageUrl: params.imageUrl,
  });

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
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
      templateUsed: true,
      templateName: selectedTemplate,
      deliveryMode: "template",
      error:
        json.error?.message ??
        `WhatsApp announcement send failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    templateUsed: true,
    templateName: selectedTemplate,
    deliveryMode: "template",
    messageId: json.messages?.[0]?.id,
  };
}

/**
 * Verifies via Meta Graph API whether a template is APPROVED on the configured WABA.
 * Never allows sending templates that are PENDING, REJECTED, or unverified.
 */
export async function checkWhatsAppTemplateApproved(templateName: string): Promise<{
  approved: boolean;
  status: string | null;
  reason?: string;
}> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const wabaId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !wabaId) {
    return {
      approved: false,
      status: null,
      reason: "WHATSAPP_ACCESS_TOKEN or WHATSAPP_BUSINESS_ACCOUNT_ID is missing.",
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${wabaId}/message_templates?name=${encodeURIComponent(templateName)}&fields=name,status`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    const json = (await res.json().catch(() => ({}))) as {
      data?: Array<{ name?: string; status?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        approved: false,
        status: null,
        reason: json.error?.message ?? `Template check failed (${res.status}).`,
      };
    }

    const match = (json.data ?? []).find((t) => t.name === templateName);
    if (!match) {
      return {
        approved: false,
        status: null,
        reason: `Template "${templateName}" was not found on WABA ${wabaId}.`,
      };
    }

    const status = match.status ?? null;
    return {
      approved: status === "APPROVED",
      status,
      reason:
        status === "APPROVED"
          ? undefined
          : `Template "${templateName}" status is ${status ?? "UNKNOWN"} (must be APPROVED).`,
    };
  } catch (err) {
    return {
      approved: false,
      status: null,
      reason: err instanceof Error ? err.message : "Template check failed.",
    };
  }
}

/**
 * Sends an approved Meta Utility Template for membership expiry reminders.
 * Never falls back to free-form text outside the 24-hour service window.
 */
export async function sendExpiryTemplateMessage(params: {
  toPhone: string;
  memberName: string;
  planName?: string;
  endDateDisplay: string;
  daysRemaining: number;
  templateName: string;
  mode?: "dynamic_3var" | "fixed_7d_2var";
}): Promise<{
  ok: boolean;
  configured: boolean;
  messageId?: string;
  error?: string;
}> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = getWhatsAppApiVersion();

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configured: false,
      error: "WhatsApp Business Cloud API credentials are not configured.",
    };
  }

  const to = normalizeWhatsAppDigits(params.toPhone);
  if (!to || to.length < 10) {
    return {
      ok: false,
      configured: true,
      error: "Invalid member phone number.",
    };
  }

  const response = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        buildExpiryTemplatePayload({
          to,
          templateName: params.templateName,
          mode: params.mode ?? "dynamic_3var",
          memberName: params.memberName,
          daysRemaining: params.daysRemaining,
          endDateDisplay: params.endDateDisplay,
        })
      ),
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
      error:
        json.error?.message ??
        `WhatsApp expiry template send failed (${response.status}).`,
    };
  }

  return {
    ok: true,
    configured: true,
    messageId: json.messages?.[0]?.id,
  };
}
