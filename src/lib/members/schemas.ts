import "@/lib/security/zod-config";
import { z } from "zod";

export const memberFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  gender: z.enum(["male", "female", "other", "none"]).optional(),
  joining_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid joining date"),
  notes: z.string().trim().max(500, "Notes too long").optional().or(z.literal("")),
});

export type MemberFormValues = z.infer<typeof memberFormSchema>;

export const registerCompleteMemberSchema = memberFormSchema
  .extend({
    assign_membership: z.boolean().default(true),
    plan_id: z.string().uuid("Select a valid membership plan").optional().or(z.literal("")),
    date_mode: z.enum(["auto", "custom"]).default("auto"),
    start_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid starting date")
      .optional()
      .or(z.literal("")),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid ending date")
      .optional()
      .or(z.literal("")),
    fee_override: z.number().min(0, "Fee cannot be negative").optional(),
    amount_paid: z.number().min(0, "Amount paid cannot be negative").default(0),
    payment_method: z.enum(["cash", "upi"]).default("cash"),
    transaction_ref: z.string().trim().max(100).optional().or(z.literal("")),
    upi_confirmed: z.boolean().default(false),
    whatsapp_receipt_consent: z.boolean().default(true),
    whatsapp_marketing_consent: z.boolean().default(true),
    idempotency_key: z.string().uuid(),
  })
  .superRefine((data, ctx) => {
    if (data.assign_membership) {
      if (!data.plan_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["plan_id"],
          message: "Please select a membership package",
        });
      }
      if (!data.start_date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["start_date"],
          message: "Starting date is required",
        });
      }
      if (!data.end_date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["end_date"],
          message: "Ending date is required",
        });
      }
      if (data.start_date && data.end_date && data.end_date < data.start_date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["end_date"],
          message: "Ending date cannot be before starting date",
        });
      }
      if (
        data.amount_paid > 0 &&
        data.payment_method === "upi" &&
        !data.upi_confirmed
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["upi_confirmed"],
          message: "Please confirm the UPI payment after verifying receipt",
        });
      }
    }
  });

export type RegisterCompleteMemberValues = z.infer<
  typeof registerCompleteMemberSchema
>;
