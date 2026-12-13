-- ============================================================================
-- CLIPVERSE — Central Control-Plane Database Migration
-- Stores user authentication linkage and encrypted per-user target DB credentials.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.user_database_credentials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  central_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  target_supabase_url TEXT NOT NULL,
  target_anon_key_encrypted TEXT NOT NULL,
  target_anon_key_preview TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  is_provisioned BOOLEAN NOT NULL DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_database_credentials ENABLE ROW LEVEL SECURITY;

-- Users can only view their own metadata (encrypted key is only handled by Edge Functions)
CREATE POLICY "central_db_creds_select_own" ON public.user_database_credentials
  FOR SELECT USING (auth.uid() = central_user_id);

CREATE POLICY "central_db_creds_delete_own" ON public.user_database_credentials
  FOR DELETE USING (auth.uid() = central_user_id);
