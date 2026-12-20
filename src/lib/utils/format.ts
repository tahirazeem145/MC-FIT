import { format, parseISO } from "date-fns";

/**
 * Formats a numeric amount in Indian Rupees (₹), e.g., ₹3,000 or ₹3,000.50.
 */
export function formatINR(amount: number | string): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(numeric)) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

/**
 * Formats an ISO date string (YYYY-MM-DD or full ISO) for display, e.g., 20 Dec 2026.
 */
export function formatDisplayDate(dateStr: string | Date): string {
  const date = typeof dateStr === "string" ? parseISO(dateStr) : dateStr;
  return format(date, "dd MMM yyyy");
}

/**
 * Returns today's date in YYYY-MM-DD format in Asia/Kolkata (IST) timezone.
 */
export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Normalizes a 10-digit Indian phone number and builds a WhatsApp click-to-chat URL.
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
