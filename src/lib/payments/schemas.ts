import "@/lib/security/zod-config";
import { z } from "zod";

export const collectPaymentSchema = z.object({
  membership_id: z.string().uuid("Please select a valid membership"),
  amount: z.coerce
    .number()
    .positive("Payment amount must be greater than zero"),
  payment_method: z.enum(["cash", "upi"]),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid payment date"),
  transaction_ref: z
    .string()
    .trim()
    .max(100, "Reference too long")
    .optional()
    .or(z.literal("")),
  idempotency_key: z.string().uuid("Invalid submission key"),
});

export type CollectPaymentValues = z.infer<typeof collectPaymentSchema>;

export const adjustmentSchema = z.object({
  payment_id: z.string().uuid("Invalid payment"),
  amount: z.coerce
    .number()
    .refine((n) => n !== 0, "Adjustment amount cannot be zero"),
  adjustment_type: z.enum(["refund", "correction"]),
  reason: z.string().trim().min(3, "Please provide a clear reason").max(300),
});

export type AdjustmentValues = z.infer<typeof adjustmentSchema>;
