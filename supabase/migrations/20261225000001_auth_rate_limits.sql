-- ============================================================================
-- MC FIT TRICHY — Dedicated Auth Rate Limiting Table & Atomic Postgres RPCs
-- ============================================================================

-- 1. Dedicated table (isolated from business audit_logs)
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  key_hash TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_window_start
  ON public.auth_rate_limits (window_start);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_updated_at
  ON public.auth_rate_limits (updated_at);

-- Enable RLS with ZERO client-accessible policies
ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.auth_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.auth_rate_limits TO service_role;

-- 2. Atomic rate-limit consume RPC (serializes concurrent requests via row lock)
CREATE OR REPLACE FUNCTION public.consume_auth_rate_limit(
  p_key_hash TEXT,
  p_max_attempts INTEGER,
  p_window_seconds INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
  v_retry_after INTEGER := 0;
  v_allowed BOOLEAN := TRUE;
BEGIN
  -- Parameter validation
  IF p_key_hash IS NULL OR LENGTH(TRIM(p_key_hash)) < 8 OR LENGTH(p_key_hash) > 64 THEN
    RAISE EXCEPTION 'Invalid rate-limit key hash';
  END IF;

  IF p_max_attempts IS NULL OR p_max_attempts < 1 OR p_max_attempts > 100 THEN
    RAISE EXCEPTION 'Invalid max_attempts parameter';
  END IF;

  IF p_window_seconds IS NULL OR p_window_seconds < 10 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid window_seconds parameter';
  END IF;

  -- Opportunistic cleanup of stale records older than 24 hours (~5% of calls)
  IF random() < 0.05 THEN
    DELETE FROM public.auth_rate_limits
    WHERE updated_at < (v_now - INTERVAL '24 hours');
  END IF;

  INSERT INTO public.auth_rate_limits (key_hash, window_start, attempt_count, updated_at)
  VALUES (TRIM(p_key_hash), v_now, 1, v_now)
  ON CONFLICT (key_hash) DO UPDATE
  SET
    attempt_count = CASE
      WHEN public.auth_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
        THEN 1
      ELSE public.auth_rate_limits.attempt_count + 1
    END,
    window_start = CASE
      WHEN public.auth_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
        THEN v_now
      ELSE public.auth_rate_limits.window_start
    END,
    updated_at = v_now
  RETURNING window_start, attempt_count INTO v_window_start, v_count;

  IF v_count > p_max_attempts THEN
    v_allowed := FALSE;
    v_retry_after := GREATEST(
      1,
      CEIL(EXTRACT(EPOCH FROM ((v_window_start + make_interval(secs => p_window_seconds)) - v_now)))::INTEGER
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', v_allowed,
    'attempt_count', v_count,
    'retry_after_seconds', v_retry_after
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_auth_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_auth_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- 3. Persistent counter reset RPC (called only on successful authentication)
CREATE OR REPLACE FUNCTION public.reset_auth_rate_limit(
  p_key_hash TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_key_hash IS NULL OR LENGTH(TRIM(p_key_hash)) < 8 OR LENGTH(p_key_hash) > 64 THEN
    RAISE EXCEPTION 'Invalid rate-limit key hash';
  END IF;

  DELETE FROM public.auth_rate_limits
  WHERE key_hash = TRIM(p_key_hash);
END;
$$;

REVOKE ALL ON FUNCTION public.reset_auth_rate_limit(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_auth_rate_limit(TEXT) TO service_role;

-- 4. Explicit maintenance cleanup RPC for expired records
CREATE OR REPLACE FUNCTION public.cleanup_expired_auth_rate_limits(
  p_max_age_seconds INTEGER DEFAULT 86400
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  IF p_max_age_seconds IS NULL OR p_max_age_seconds < 60 OR p_max_age_seconds > 2592000 THEN
    RAISE EXCEPTION 'Invalid max_age_seconds parameter';
  END IF;

  DELETE FROM public.auth_rate_limits
  WHERE updated_at < (NOW() - make_interval(secs => p_max_age_seconds));

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_auth_rate_limits(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_auth_rate_limits(INTEGER) TO service_role;
