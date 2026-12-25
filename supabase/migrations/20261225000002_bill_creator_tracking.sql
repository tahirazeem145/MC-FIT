-- ============================================================================
-- MC FIT TRICHY — Bill Creator Identification (Owner / Trainer)
-- Safe, additive migration preserving all historical bills as Legacy.
-- ============================================================================

-- 1. Add nullable creator tracking columns to public.bills
ALTER TABLE public.bills
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by_role TEXT,
  ADD COLUMN IF NOT EXISTS created_by_name TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'bills_created_by_role_check'
  ) THEN
    ALTER TABLE public.bills
      ADD CONSTRAINT bills_created_by_role_check
      CHECK (created_by_role IS NULL OR created_by_role IN ('owner', 'trainer'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bills_created_by
  ON public.bills(created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bills_created_by_role
  ON public.bills(created_by_role)
  WHERE created_by_role IS NOT NULL;

-- 2. Enforce creator immutability on already-generated bills
CREATE OR REPLACE FUNCTION private.prevent_bill_creator_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_by_role IS DISTINCT FROM OLD.created_by_role
     OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name THEN
    RAISE EXCEPTION 'Bill creator information is immutable and cannot be modified';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bills_immutable_creator ON public.bills;
CREATE TRIGGER trg_bills_immutable_creator
  BEFORE UPDATE ON public.bills
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_bill_creator_mutation();

-- 3. Update centralized atomic record_payment() RPC to capture authenticated creator
CREATE OR REPLACE FUNCTION public.record_payment(
  p_membership_id UUID,
  p_amount NUMERIC,
  p_payment_method TEXT,
  p_payment_date DATE,
  p_transaction_ref TEXT,
  p_idempotency_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_collector_id UUID := (SELECT auth.uid());
  v_collector_name TEXT;
  v_collector_role TEXT;
  v_existing_payment public.payments%ROWTYPE;
  v_existing_bill public.bills%ROWTYPE;
  v_membership public.memberships%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_settings public.gym_settings%ROWTYPE;
  v_prev_paid NUMERIC(12, 2);
  v_new_total_paid NUMERIC(12, 2);
  v_outstanding NUMERIC(12, 2);
  v_payment_id UUID;
  v_bill_id UUID;
  v_bill_number TEXT;
  v_snapshot JSONB;
BEGIN
  -- 1. Verify active authenticated staff
  IF v_collector_id IS NULL OR NOT private.is_active_staff() THEN
    RAISE EXCEPTION 'Unauthorized: Active staff account required';
  END IF;

  -- 2. Validate inputs
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  IF p_payment_method NOT IN ('cash', 'upi') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  -- 3. Idempotency check (prevent duplicate submissions)
  SELECT * INTO v_existing_payment
  FROM public.payments
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    SELECT * INTO v_existing_bill
    FROM public.bills
    WHERE payment_id = v_existing_payment.id;

    RETURN jsonb_build_object(
      'payment_id', v_existing_payment.id,
      'bill_id', v_existing_bill.id,
      'bill_number', v_existing_bill.bill_number,
      'duplicate', TRUE
    );
  END IF;

  -- 4. Lock membership row to prevent concurrent overpayment race conditions
  SELECT * INTO v_membership
  FROM public.memberships
  WHERE id = p_membership_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership not found';
  END IF;

  SELECT * INTO v_member
  FROM public.members
  WHERE id = v_membership.member_id;

  SELECT full_name, role INTO v_collector_name, v_collector_role
  FROM public.profiles
  WHERE id = v_collector_id;

  IF v_collector_role NOT IN ('owner', 'trainer') THEN
    RAISE EXCEPTION 'Unauthorized: Invalid staff role';
  END IF;

  SELECT * INTO v_settings
  FROM public.gym_settings
  WHERE id = 1;

  -- 5. Compute previously paid (payments + adjustments)
  SELECT
    COALESCE((SELECT SUM(amount) FROM public.payments WHERE membership_id = p_membership_id), 0)
    + COALESCE((SELECT SUM(amount) FROM public.payment_adjustments WHERE membership_id = p_membership_id), 0)
  INTO v_prev_paid;

  IF (v_prev_paid + p_amount) > v_membership.fee_amount THEN
    RAISE EXCEPTION 'Payment exceeds remaining balance of %', (v_membership.fee_amount - v_prev_paid);
  END IF;

  v_new_total_paid := v_prev_paid + p_amount;
  v_outstanding := GREATEST(v_membership.fee_amount - v_new_total_paid, 0);

  -- 6. Insert payment
  INSERT INTO public.payments (
    membership_id,
    member_id,
    amount,
    payment_method,
    transaction_ref,
    payment_date,
    collected_by,
    idempotency_key
  ) VALUES (
    p_membership_id,
    v_membership.member_id,
    p_amount,
    p_payment_method,
    NULLIF(TRIM(p_transaction_ref), ''),
    COALESCE(p_payment_date, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE),
    v_collector_id,
    p_idempotency_key
  )
  RETURNING id INTO v_payment_id;

  -- 7. Generate concurrency-safe bill number and immutable snapshot
  v_bill_number := private.generate_bill_number(
    COALESCE(p_payment_date, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE)
  );

  v_snapshot := jsonb_build_object(
    'gym_name', COALESCE(v_settings.gym_name, 'MC FIT TRICHY'),
    'gym_address', COALESCE(v_settings.address, 'Tiruchirappalli, Tamil Nadu, India'),
    'gym_phone', COALESCE(v_settings.phone, ''),
    'gym_email', COALESCE(v_settings.email, ''),
    'gym_logo_url', v_settings.logo_url,
    'bill_number', v_bill_number,
    'payment_date', COALESCE(p_payment_date, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE),
    'member_name', v_member.full_name,
    'member_phone', v_member.phone,
    'plan_name', v_membership.plan_name_snapshot,
    'start_date', v_membership.start_date,
    'end_date', v_membership.end_date,
    'total_fee', v_membership.fee_amount,
    'previously_paid', v_prev_paid,
    'current_payment', p_amount,
    'total_paid', v_new_total_paid,
    'outstanding_balance', v_outstanding,
    'payment_method', p_payment_method,
    'transaction_ref', NULLIF(TRIM(p_transaction_ref), ''),
    'collected_by', v_collector_name,
    'created_by_role', v_collector_role,
    'created_by_name', v_collector_name
  );

  INSERT INTO public.bills (
    payment_id,
    bill_number,
    snapshot,
    created_by,
    created_by_role,
    created_by_name
  )
  VALUES (
    v_payment_id,
    v_bill_number,
    v_snapshot,
    v_collector_id,
    v_collector_role,
    v_collector_name
  )
  RETURNING id INTO v_bill_id;

  -- 8. Audit log
  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, details)
  VALUES (
    v_collector_id,
    'payment.collected',
    'payment',
    v_payment_id,
    jsonb_build_object(
      'bill_number', v_bill_number,
      'membership_id', p_membership_id,
      'member_id', v_membership.member_id,
      'amount', p_amount,
      'payment_method', p_payment_method,
      'created_by_role', v_collector_role,
      'created_by_name', v_collector_name
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'duplicate', FALSE
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_payment(UUID, NUMERIC, TEXT, DATE, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_payment(UUID, NUMERIC, TEXT, DATE, TEXT, UUID) TO authenticated;
