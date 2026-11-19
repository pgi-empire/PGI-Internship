-- =====================================================================
-- Migration 023: Cohort & Direct Messages
-- Supports:
-- 1. Community Cohort Channel (connects all interns & admins)
-- 2. 1-on-1 Direct Private Chat between interns and admins
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.cohort_messages (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  channel text NOT NULL DEFAULT 'community' CHECK (channel IN ('community', 'direct')),
  recipient_id text, -- for direct messages: student user_id or student_id
  recipient_name text, -- e.g. student full name or 'System Administrator'
  sender_id text NOT NULL,
  sender_name text NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('student', 'admin')),
  student_id text, -- e.g. PGI-S26-0103
  track_title text, -- e.g. Data Science & Analytics
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cohort_messages_channel ON public.cohort_messages(channel);
CREATE INDEX IF NOT EXISTS idx_cohort_messages_recipient ON public.cohort_messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_cohort_messages_sender ON public.cohort_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_cohort_messages_student_id ON public.cohort_messages(student_id);
CREATE INDEX IF NOT EXISTS idx_cohort_messages_created ON public.cohort_messages(created_at desc);

ALTER TABLE public.cohort_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cohort_messages_read_policy ON public.cohort_messages;
CREATE POLICY cohort_messages_read_policy ON public.cohort_messages
  FOR SELECT USING (
    channel = 'community' 
    OR sender_id = auth.uid()::text 
    OR recipient_id = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS cohort_messages_insert_policy ON public.cohort_messages;
CREATE POLICY cohort_messages_insert_policy ON public.cohort_messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );
