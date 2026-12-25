-- ============================================================================
-- Migration 0009: Problem Reports (Shake-to-Report) & Profile Name/Gender
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS gender TEXT;

CREATE TABLE IF NOT EXISTS public.problem_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reporter_name TEXT NOT NULL,
  reporter_email TEXT,
  category TEXT NOT NULL,
  request_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  expected_behavior TEXT,
  actual_behavior TEXT,
  steps_to_reproduce TEXT,
  screenshot_url TEXT,
  app_version TEXT,
  device_model TEXT,
  os_info TEXT,
  current_screen TEXT,
  diagnostics JSONB DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'under_review', 'in_progress', 'resolved', 'rejected')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_problem_reports_user_id ON public.problem_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_problem_reports_status ON public.problem_reports(status);
CREATE INDEX IF NOT EXISTS idx_problem_reports_created_at ON public.problem_reports(created_at DESC);

ALTER TABLE public.problem_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own problem reports" ON public.problem_reports;
CREATE POLICY "Users can insert own problem reports"
  ON public.problem_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

DROP POLICY IF EXISTS "Users can view own problem reports" ON public.problem_reports;
CREATE POLICY "Users can view own problem reports"
  ON public.problem_reports
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update problem reports" ON public.problem_reports;
CREATE POLICY "Admins can update problem reports"
  ON public.problem_reports
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
