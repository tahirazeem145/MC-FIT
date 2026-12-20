-- ============================================================================
-- MC FIT TRICHY — Phase 2: Security Helpers, Atomic Billing RPCs & Views
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Role helper functions (placed in non-exposed `private` schema)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_active = TRUE
      AND role IN ('owner', 'trainer')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_active = TRUE
      AND role = 'owner'
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Concurrency-safe bill number generator: MC-YYYY-NNN
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.generate_bill_number(p_payment_date DATE)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_year INTEGER := EXTRACT(YEAR FROM p_payment_date)::INTEGER;
  v_seq INTEGER;
BEGIN
  INSERT INTO public.bill_sequences (bill_year, last_number)
  VALUES (v_year, 1)
  ON CONFLICT (bill_year)
  DO UPDATE SET last_number = public.bill_sequences.last_number + 1
  RETURNING last_number INTO v_seq;

  RETURN 'MC-' || v_year::TEXT || '-' || LPAD(v_seq::TEXT, 3, '0');
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Atomic, Idempotent Payment + Bill Recording RPC
-- ----------------------------------------------------------------------------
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

  SELECT full_name INTO v_collector_name
  FROM public.profiles
  WHERE id = v_collector_id;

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
    'collected_by', v_collector_name
  );

  INSERT INTO public.bills (payment_id, bill_number, snapshot)
  VALUES (v_payment_id, v_bill_number, v_snapshot)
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
      'payment_method', p_payment_method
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

-- ----------------------------------------------------------------------------
-- 4. Owner-only Payment Adjustment / Refund RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_payment_adjustment(
  p_payment_id UUID,
  p_amount NUMERIC,
  p_adjustment_type TEXT,
  p_reason TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_owner_id UUID := (SELECT auth.uid());
  v_payment public.payments%ROWTYPE;
  v_adj_id UUID;
BEGIN
  IF v_owner_id IS NULL OR NOT private.is_owner() THEN
    RAISE EXCEPTION 'Forbidden: Only Owner can record refunds or adjustments';
  END IF;

  IF p_adjustment_type NOT IN ('refund', 'correction') THEN
    RAISE EXCEPTION 'Invalid adjustment type';
  END IF;

  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Adjustment reason is required';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  INSERT INTO public.payment_adjustments (
    payment_id,
    membership_id,
    amount,
    adjustment_type,
    reason,
    created_by
  ) VALUES (
    p_payment_id,
    v_payment.membership_id,
    p_amount,
    p_adjustment_type,
    TRIM(p_reason),
    v_owner_id
  )
  RETURNING id INTO v_adj_id;

  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, details)
  VALUES (
    v_owner_id,
    'payment.' || p_adjustment_type,
    'payment_adjustment',
    v_adj_id,
    jsonb_build_object(
      'payment_id', p_payment_id,
      'amount', p_amount,
      'reason', TRIM(p_reason)
    )
  );

  RETURN v_adj_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_payment_adjustment(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_payment_adjustment(UUID, NUMERIC, TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Security-Invoker View for Computed Membership & Payment Statuses
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.membership_financials
WITH (security_invoker = true) AS
SELECT
  ms.id,
  ms.member_id,
  ms.plan_id,
  ms.renewed_from_id,
  ms.plan_name_snapshot,
  ms.start_date,
  ms.end_date,
  ms.fee_amount,
  ms.payment_due_date,
  ms.created_by,
  ms.created_at,
  COALESCE(p_agg.paid_sum, 0)::NUMERIC(12, 2) AS gross_paid,
  COALESCE(a_agg.adj_sum, 0)::NUMERIC(12, 2) AS adjustments_sum,
  (COALESCE(p_agg.paid_sum, 0) + COALESCE(a_agg.adj_sum, 0))::NUMERIC(12, 2) AS total_paid,
  GREATEST(ms.fee_amount - (COALESCE(p_agg.paid_sum, 0) + COALESCE(a_agg.adj_sum, 0)), 0)::NUMERIC(12, 2) AS outstanding_amount,
  (ms.end_date - (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE) AS days_remaining,
  CASE
    WHEN ms.end_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE THEN 'expired'
    WHEN ms.end_date <= ((NOW() AT TIME ZONE 'Asia/Kolkata')::DATE + COALESCE(gs.expiry_warning_days, 7)) THEN 'expiring_soon'
    ELSE 'active'
  END AS membership_status,
  CASE
    WHEN (COALESCE(p_agg.paid_sum, 0) + COALESCE(a_agg.adj_sum, 0)) >= ms.fee_amount THEN 'paid'
    WHEN (
      (ms.payment_due_date IS NOT NULL AND (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE > ms.payment_due_date)
      OR (ms.payment_due_date IS NULL AND (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE > (ms.start_date + COALESCE(gs.payment_grace_days, 7)))
    ) THEN 'overdue'
    WHEN (COALESCE(p_agg.paid_sum, 0) + COALESCE(a_agg.adj_sum, 0)) > 0 THEN 'partially_paid'
    ELSE 'pending'
  END AS payment_status
FROM public.memberships ms
CROSS JOIN (SELECT expiry_warning_days, payment_grace_days FROM public.gym_settings WHERE id = 1) gs
LEFT JOIN (
  SELECT membership_id, SUM(amount) AS paid_sum
  FROM public.payments
  GROUP BY membership_id
) p_agg ON p_agg.membership_id = ms.id
LEFT JOIN (
  SELECT membership_id, SUM(amount) AS adj_sum
  FROM public.payment_adjustments
  GROUP BY membership_id
) a_agg ON a_agg.membership_id = ms.id;
