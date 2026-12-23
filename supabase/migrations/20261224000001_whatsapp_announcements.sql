-- General WhatsApp Announcements & Per-Recipient Delivery Tracking
CREATE TABLE IF NOT EXISTS public.whatsapp_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message_body TEXT NOT NULL,
  image_url TEXT,
  image_storage_path TEXT,
  total_eligible INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_announcement_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id UUID NOT NULL REFERENCES public.whatsapp_announcements(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  recipient_phone TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'template' CHECK (delivery_mode IN ('template', 'text', 'image')),
  template_name TEXT,
  wa_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED')),
  error_message TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_attempted_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_announcement_member UNIQUE (announcement_id, member_id)
);

CREATE INDEX IF NOT EXISTS idx_wa_ann_recipients_wa_id
  ON public.whatsapp_announcement_recipients (wa_message_id)
  WHERE wa_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wa_ann_recipients_ann_id
  ON public.whatsapp_announcement_recipients (announcement_id);

ALTER TABLE public.whatsapp_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_announcement_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can view whatsapp_announcements" ON public.whatsapp_announcements;
CREATE POLICY "Owner can view whatsapp_announcements"
  ON public.whatsapp_announcements
  FOR SELECT
  USING (private.is_owner());

DROP POLICY IF EXISTS "Owner can view whatsapp_announcement_recipients" ON public.whatsapp_announcement_recipients;
CREATE POLICY "Owner can view whatsapp_announcement_recipients"
  ON public.whatsapp_announcement_recipients
  FOR SELECT
  USING (private.is_owner());
