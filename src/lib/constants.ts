export const GYM_BRAND = {
  name: "MC FIT TRICHY",
  subtitle: "Gym & Fitness Studio",
  location: "Tiruchirappalli, Tamil Nadu, India",
  timezone: "Asia/Kolkata",
  currency: "INR",
  billPrefix: "MC",
} as const;

export const USER_ROLES = {
  OWNER: "owner",
  TRAINER: "trainer",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const PAYMENT_METHODS = {
  CASH: "cash",
  UPI: "upi",
} as const;

export type PaymentMethod =
  (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const MEMBERSHIP_STATUS = {
  ACTIVE: "active",
  EXPIRING_SOON: "expiring_soon",
  EXPIRED: "expired",
} as const;

export type MembershipStatus =
  (typeof MEMBERSHIP_STATUS)[keyof typeof MEMBERSHIP_STATUS];

export const PAYMENT_STATUS = {
  PAID: "paid",
  PARTIALLY_PAID: "partially_paid",
  PENDING: "pending",
  OVERDUE: "overdue",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];
