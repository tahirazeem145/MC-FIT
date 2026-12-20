-- ============================================================================
-- MC FIT TRICHY — Phase 2: Row Level Security (RLS) Policies & Seed Data
-- ============================================================================

-- Enable RLS on every table in public schema
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. profiles policies
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_self_or_owner" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_owner());

CREATE POLICY "profiles_insert_owner_only" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.is_owner());

CREATE POLICY "profiles_update_owner_only" ON public.profiles
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

-- ----------------------------------------------------------------------------
-- 2. members policies (Active Owner & Trainer can view/add/edit; Owner can delete if needed)
-- ----------------------------------------------------------------------------
CREATE POLICY "members_select_staff" ON public.members
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "members_insert_staff" ON public.members
  FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

CREATE POLICY "members_update_staff" ON public.members
  FOR UPDATE TO authenticated
  USING (private.is_active_staff())
  WITH CHECK (private.is_active_staff());

-- ----------------------------------------------------------------------------
-- 3. membership_plans policies (Staff can read; Owner-only manage)
-- ----------------------------------------------------------------------------
CREATE POLICY "plans_select_staff" ON public.membership_plans
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "plans_insert_owner" ON public.membership_plans
  FOR INSERT TO authenticated
  WITH CHECK (private.is_owner());

CREATE POLICY "plans_update_owner" ON public.membership_plans
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

-- ----------------------------------------------------------------------------
-- 4. memberships policies (Staff can read & insert; Owner can update dates/due date)
-- ----------------------------------------------------------------------------
CREATE POLICY "memberships_select_staff" ON public.memberships
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "memberships_insert_staff" ON public.memberships
  FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

CREATE POLICY "memberships_update_owner" ON public.memberships
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

-- ----------------------------------------------------------------------------
-- 5. payments & bills policies
-- Note: Inserts happen via SECURITY DEFINER RPC `record_payment`.
-- Trainers can view individual member payments/bills, while Owner-only reports
-- and aggregate endpoints are strictly guarded server-side + by role checks.
-- ----------------------------------------------------------------------------
CREATE POLICY "payments_select_staff" ON public.payments
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "bills_select_staff" ON public.bills
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

-- ----------------------------------------------------------------------------
-- 6. payment_adjustments policies (Owner-only)
-- ----------------------------------------------------------------------------
CREATE POLICY "adjustments_select_owner" ON public.payment_adjustments
  FOR SELECT TO authenticated
  USING (private.is_owner());

-- ----------------------------------------------------------------------------
-- 7. bill_sequences (Internal only — no direct client access)
-- ----------------------------------------------------------------------------
-- Intentionally no SELECT/INSERT/UPDATE policies for authenticated/anon.

-- ----------------------------------------------------------------------------
-- 8. reminders policies
-- ----------------------------------------------------------------------------
CREATE POLICY "reminders_select_staff" ON public.reminders
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "reminders_insert_staff" ON public.reminders
  FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

-- ----------------------------------------------------------------------------
-- 9. gym_settings policies (Staff can read UPI QR & Gym info for receipts; Owner-only update)
-- ----------------------------------------------------------------------------
CREATE POLICY "gym_settings_select_staff" ON public.gym_settings
  FOR SELECT TO authenticated
  USING (private.is_active_staff());

CREATE POLICY "gym_settings_update_owner" ON public.gym_settings
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

-- ----------------------------------------------------------------------------
-- 10. audit_logs policies (Owner-only read; staff can insert operational logs; no update/delete)
-- ----------------------------------------------------------------------------
CREATE POLICY "audit_logs_select_owner" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (private.is_owner());

CREATE POLICY "audit_logs_insert_staff" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (private.is_active_staff());

-- ----------------------------------------------------------------------------
-- 11. Seed Data (Singleton Gym Settings + Default Membership Plans)
-- ----------------------------------------------------------------------------
INSERT INTO public.gym_settings (id, gym_name, address, phone, email, expiry_warning_days, payment_grace_days)
VALUES (
  1,
  'MC FIT TRICHY',
  'Tiruchirappalli, Tamil Nadu, India',
  '+91 98765 43210',
  'info@mcfittrichy.in',
  7,
  7
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.membership_plans (name, duration_months, duration_days, price, description, is_active)
VALUES
  ('1 Month', 1, NULL, 1200.00, 'Standard 1 month gym membership', TRUE),
  ('2 Months', 2, NULL, 2200.00, 'Standard 2 months gym membership', TRUE),
  ('3 Months', 3, NULL, 3000.00, 'Quarterly 3 months gym membership', TRUE),
  ('6 Months', 6, NULL, 5500.00, 'Half-yearly 6 months gym membership', TRUE),
  ('12 Months', 12, NULL, 10000.00, 'Annual 12 months gym membership', TRUE)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 12. Storage Bucket for Gym Assets (Logo & UPI QR)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('gym-assets', 'gym-assets', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "gym_assets_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'gym-assets');

CREATE POLICY "gym_assets_owner_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gym-assets' AND private.is_owner());

CREATE POLICY "gym_assets_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'gym-assets' AND private.is_owner())
  WITH CHECK (bucket_id = 'gym-assets' AND private.is_owner());
