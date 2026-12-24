-- 1. Individual Expiry Reminder Toggles in gym_settings
-- 7-day ON by default, 3-day ON by default, 1-day OFF by default
ALTER TABLE public.gym_settings
  ADD COLUMN IF NOT EXISTS remind_7d_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS remind_3d_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS remind_1d_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. WhatsApp Cloud API Delivery Tracking on reminders
ALTER TABLE public.reminders
  ADD COLUMN IF NOT EXISTS wa_message_id TEXT,
  ADD COLUMN IF NOT EXISTS template_name TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

ALTER TABLE public.reminders
  DROP CONSTRAINT IF EXISTS reminders_delivery_status_check;

ALTER TABLE public.reminders
  ADD CONSTRAINT reminders_delivery_status_check
  CHECK (delivery_status = ANY (ARRAY[
    'pending'::text,
    'prepared'::text,
    'sent_manually'::text,
    'expired'::text,
    'opened'::text,
    'queued'::text,
    'sent'::text,
    'delivered'::text,
    'read'::text,
    'failed'::text,
    'cancelled'::text
  ]));

CREATE INDEX IF NOT EXISTS idx_reminders_wa_message_id
  ON public.reminders (wa_message_id)
  WHERE wa_message_id IS NOT NULL;
