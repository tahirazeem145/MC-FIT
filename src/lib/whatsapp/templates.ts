/**
 * Pure Meta WhatsApp Cloud API v27.0 payload builders and template selection helpers.
 * Kept free of network/DB side effects so they can be unit-tested directly.
 */

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildReceiptTemplatePayload(params: {
  to: string;
  templateName: string;
  mediaId: string;
  filename: string;
  memberName: string;
  amountPlain: string;
  billNumber: string;
}) {
  return {
    messaging_product: "whatsapp" as const,
    recipient_type: "individual" as const,
    to: params.to,
    type: "template" as const,
    template: {
      name: params.templateName,
      language: { code: "en" },
      components: [
        {
          type: "header" as const,
          parameters: [
            {
              type: "document" as const,
              document: {
                id: params.mediaId,
                filename: params.filename,
              },
            },
          ],
        },
        {
          type: "body" as const,
          parameters: [
            { type: "text" as const, text: params.memberName },
            { type: "text" as const, text: params.amountPlain },
            { type: "text" as const, text: params.billNumber },
          ],
        },
      ],
    },
  };
}

export function resolveExpiryTemplateConfig(params: {
  daysRemaining: number;
  dynamicTemplateName?: string | null;
  sevenDayTemplateName?: string | null;
}): {
  allowed: boolean;
  templateName: string | null;
  mode: "dynamic_3var" | "fixed_7d_2var" | "blocked";
  reason?: string;
} {
  const dynamicName = params.dynamicTemplateName?.trim() || null;
  const sevenDayName = params.sevenDayTemplateName?.trim() || null;

  // If the configured dynamic template is actually the fixed 7-day template, treat it as fixed 7-day only.
  const isDynamicActuallyFixed7d =
    dynamicName !== null && dynamicName === "membership_expiry_7d";

  if (dynamicName && !isDynamicActuallyFixed7d) {
    return {
      allowed: true,
      templateName: dynamicName,
      mode: "dynamic_3var",
    };
  }

  const fixed7dCandidate = isDynamicActuallyFixed7d
    ? dynamicName
    : sevenDayName;

  if (fixed7dCandidate && params.daysRemaining === 7) {
    return {
      allowed: true,
      templateName: fixed7dCandidate,
      mode: "fixed_7d_2var",
    };
  }

  if (fixed7dCandidate && params.daysRemaining !== 7) {
    return {
      allowed: false,
      templateName: null,
      mode: "blocked",
      reason: `Template "${fixed7dCandidate}" only supports 7-day reminders and cannot be sent for ${params.daysRemaining}-day reminders. Submit and configure a dynamic 3-variable template.`,
    };
  }

  return {
    allowed: false,
    templateName: null,
    mode: "blocked",
    reason: "WHATSAPP_EXPIRY_TEMPLATE_NAME is not configured.",
  };
}

export function buildExpiryTemplatePayload(params: {
  to: string;
  templateName: string;
  mode: "dynamic_3var" | "fixed_7d_2var";
  memberName: string;
  daysRemaining: number;
  endDateDisplay: string;
}) {
  const parameters =
    params.mode === "fixed_7d_2var"
      ? [
          { type: "text" as const, text: params.memberName },
          { type: "text" as const, text: params.endDateDisplay },
        ]
      : [
          { type: "text" as const, text: params.memberName },
          { type: "text" as const, text: String(params.daysRemaining) },
          { type: "text" as const, text: params.endDateDisplay },
        ];

  return {
    messaging_product: "whatsapp" as const,
    recipient_type: "individual" as const,
    to: params.to,
    type: "template" as const,
    template: {
      name: params.templateName,
      language: { code: "en" },
      components: [
        {
          type: "body" as const,
          parameters,
        },
      ],
    },
  };
}

export function formatAnnouncementCombinedMessage(
  title: string,
  messageBody: string
): string {
  const cleanTitle = title.trim();
  const cleanBody = messageBody.trim();
  if (!cleanTitle) return cleanBody;
  if (!cleanBody) return cleanTitle;
  return `${cleanTitle} — ${cleanBody}`;
}

export function buildAnnouncementTemplatePayload(params: {
  to: string;
  templateName: string;
  memberName: string;
  title: string;
  messageBody: string;
  imageUrl?: string | null;
}) {
  const hasImage = Boolean(params.imageUrl?.trim());
  const combinedMessage = formatAnnouncementCombinedMessage(
    params.title,
    params.messageBody
  );

  return {
    messaging_product: "whatsapp" as const,
    recipient_type: "individual" as const,
    to: params.to,
    type: "template" as const,
    template: {
      name: params.templateName,
      language: { code: "en" },
      components: [
        ...(hasImage
          ? [
              {
                type: "header" as const,
                parameters: [
                  {
                    type: "image" as const,
                    image: { link: params.imageUrl!.trim() },
                  },
                ],
              },
            ]
          : []),
        {
          type: "body" as const,
          parameters: [
            { type: "text" as const, text: params.memberName },
            { type: "text" as const, text: combinedMessage },
          ],
        },
      ],
    },
  };
}

export interface ExpiryCandidateInput {
  membershipId: string;
  memberId: string;
  memberName: string;
  endDate: string;
  daysRemaining: number;
  membershipStatus: string;
  whatsappMarketingConsent: boolean | null;
  latestEndDateForMember: string;
}

export function selectEligibleExpiryReminders(params: {
  rows: ExpiryCandidateInput[];
  remind7d: boolean;
  remind3d: boolean;
  remind1d: boolean;
  alreadyHandledKeys: Set<string>;
}) {
  const selected: Array<{
    membershipId: string;
    memberId: string;
    reminderType: "expiry_7d" | "expiry_3d" | "expiry_tomorrow";
    daysRemaining: number;
    endDate: string;
  }> = [];

  const seen = new Set(params.alreadyHandledKeys);

  for (const row of params.rows) {
    if (row.whatsappMarketingConsent === false) continue;
    if (row.latestEndDateForMember > row.endDate) continue;
    if (!["active", "expiring_soon"].includes(row.membershipStatus)) continue;

    let reminderType: "expiry_7d" | "expiry_3d" | "expiry_tomorrow" | null =
      null;
    if (row.daysRemaining === 7 && params.remind7d) {
      reminderType = "expiry_7d";
    } else if (row.daysRemaining === 3 && params.remind3d) {
      reminderType = "expiry_3d";
    } else if (row.daysRemaining === 1 && params.remind1d) {
      reminderType = "expiry_tomorrow";
    }

    if (!reminderType) continue;

    const key = `${row.membershipId}:${reminderType}`;
    if (seen.has(key)) continue;
    seen.add(key);

    selected.push({
      membershipId: row.membershipId,
      memberId: row.memberId,
      reminderType,
      daysRemaining: row.daysRemaining,
      endDate: row.endDate,
    });
  }

  return selected;
}
