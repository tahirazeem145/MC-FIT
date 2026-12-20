/**
 * Core database types for MC FIT TRICHY.
 * Expanded and kept in sync with Supabase PostgreSQL schema in Phase 2.
 */
import type { PaymentMethod, UserRole } from "@/lib/constants";

export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  phone: string | null;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  gender: string | null;
  joining_date: string;
  notes: string | null;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  duration_months: number | null;
  duration_days: number | null;
  price: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  membership_id: string;
  member_id: string;
  amount: number;
  payment_method: PaymentMethod;
  transaction_ref: string | null;
  payment_date: string;
  collected_by: string;
  idempotency_key: string;
  created_at: string;
}
