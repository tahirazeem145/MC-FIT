-- ============================================================================
-- MC FIT TRICHY — Phase 2: Initial Database Schema
-- PostgreSQL (Supabase) | Timezone: Asia/Kolkata | Currency: INR (NUMERIC)
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Non-exposed schema for internal security helper functions
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (Authenticated Owner & Trainer accounts)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  username TEXT UNIQUE,
  phone TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'trainer')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role_active ON public.profiles(role, is_active);
CREATE INDEX idx_profiles_full_name_lower ON public.profiles(LOWER(full_name));

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. members (Gym customers — no login accounts)
-- ----------------------------------------------------------------------------
CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE CHECK (phone ~ '^[6-9][0-9]{9}$'),
  email TEXT,
  gender TEXT CHECK (gender IN ('male', 'female', 'other') OR gender IS NULL),
  joining_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  notes TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_members_name ON public.members(LOWER(full_name));
CREATE INDEX idx_members_archived ON public.members(is_archived);
CREATE INDEX idx_members_joining_date ON public.members(joining_date DESC);

CREATE TRIGGER trg_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. membership_plans (Owner-managed plans)
-- ----------------------------------------------------------------------------
CREATE TABLE public.membership_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  duration_months INTEGER CHECK (duration_months IS NULL OR duration_months > 0),
  duration_days INTEGER CHECK (duration_days IS NULL OR duration_days > 0),
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_plan_duration CHECK (
    duration_months IS NOT NULL OR duration_days IS NOT NULL
  )
);

CREATE TRIGGER trg_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. memberships (Every registration & renewal is a separate immutable-history row)
-- ----------------------------------------------------------------------------
CREATE TABLE public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES public.membership_plans(id) ON DELETE RESTRICT,
  renewed_from_id UUID REFERENCES public.memberships(id) ON DELETE SET NULL,
  plan_name_snapshot TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  fee_amount NUMERIC(12, 2) NOT NULL CHECK (fee_amount >= 0),
  payment_due_date DATE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_membership_dates CHECK (end_date >= start_date)
);

CREATE INDEX idx_memberships_member_id ON public.memberships(member_id, end_date DESC);
CREATE INDEX idx_memberships_end_date ON public.memberships(end_date);
CREATE INDEX idx_memberships_created_at ON public.memberships(created_at DESC);

CREATE TRIGGER trg_memberships_updated_at
  BEFORE UPDATE ON public.memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. payments (Every installment is a separate append-only transaction)
-- ----------------------------------------------------------------------------
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE RESTRICT,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi')),
  transaction_ref TEXT,
  payment_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  collected_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  idempotency_key UUID NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_membership_id ON public.payments(membership_id);
CREATE INDEX idx_payments_member_id ON public.payments(member_id);
CREATE INDEX idx_payments_payment_date ON public.payments(payment_date DESC);
CREATE INDEX idx_payments_collected_by ON public.payments(collected_by);

-- ----------------------------------------------------------------------------
-- 6. payment_adjustments (Controlled Owner-only refunds / corrections)
-- ----------------------------------------------------------------------------
CREATE TABLE public.payment_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  membership_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount <> 0),
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('refund', 'correction')),
  reason TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_adjustments_payment ON public.payment_adjustments(payment_id);
CREATE INDEX idx_payment_adjustments_membership ON public.payment_adjustments(membership_id);

-- ----------------------------------------------------------------------------
-- 7. bill_sequences & bills (Concurrency-safe unique bill numbers MC-YYYY-NNN)
-- ----------------------------------------------------------------------------
CREATE TABLE public.bill_sequences (
  bill_year INTEGER PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  bill_number TEXT NOT NULL UNIQUE,
  snapshot JSONB NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bills_issued_at ON public.bills(issued_at DESC);

-- ----------------------------------------------------------------------------
-- 8. reminders (Manual WhatsApp & future Cloud API history)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  membership_id UUID REFERENCES public.memberships(id) ON DELETE SET NULL,
  reminder_type TEXT NOT NULL CHECK (
    reminder_type IN ('expiry_7d', 'expiry_3d', 'expiry_tomorrow', 'expired', 'payment_due', 'custom')
  ),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp_manual', 'whatsapp_api')),
  message_body TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'opened' CHECK (
    delivery_status IN ('opened', 'queued', 'sent', 'delivered', 'failed')
  ),
  sent_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reminders_member_id ON public.reminders(member_id, sent_at DESC);

-- ----------------------------------------------------------------------------
-- 9. gym_settings (Singleton configuration row id = 1)
-- ----------------------------------------------------------------------------
CREATE TABLE public.gym_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  gym_name TEXT NOT NULL DEFAULT 'MC FIT TRICHY',
  logo_url TEXT,
  address TEXT NOT NULL DEFAULT 'Tiruchirappalli, Tamil Nadu, India',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  upi_id TEXT,
  upi_qr_url TEXT,
  expiry_warning_days INTEGER NOT NULL DEFAULT 7 CHECK (expiry_warning_days BETWEEN 1 AND 30),
  payment_grace_days INTEGER NOT NULL DEFAULT 7 CHECK (payment_grace_days BETWEEN 0 AND 60),
  auto_reminders_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_gym_settings_updated_at
  BEFORE UPDATE ON public.gym_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. audit_logs (Append-only audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
