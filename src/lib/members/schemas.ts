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
