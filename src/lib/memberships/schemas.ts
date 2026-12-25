import "@/lib/security/zod-config";
import { z } from "zod";

export const membershipPlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name is required").max(80),
  duration_type: z.enum(["months", "days"]),
  duration_value: z.coerce
    .number()
    .int("Duration must be a whole number")
    .min(1, "Duration must be at least 1")
    .max(3650, "Duration is too large"),
  price: z.coerce.number().min(0, "Price cannot be negative"),
  description: z.string().trim().max(300).optional().or(z.literal("")),
});

export type MembershipPlanFormValues = z.infer<typeof membershipPlanSchema>;

export const assignMembershipSchema = z
  .object({
    member_id: z.string().uuid("Please select a valid member"),
    plan_id: z.string().uuid("Please select a membership plan"),
    renewed_from_id: z.string().uuid().optional().nullable(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date"),
    fee_override: z.coerce.number().min(0).optional(),
    payment_due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .or(z.literal("")),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after the start date",
    path: ["end_date"],
  });

export type AssignMembershipValues = z.infer<typeof assignMembershipSchema>;
