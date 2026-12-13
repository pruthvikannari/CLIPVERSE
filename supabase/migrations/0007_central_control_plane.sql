-- ============================================================================
-- CLIPVERSE — Central Control-Plane Database Migration (0007)
--
-- Runs ONLY on CLIPVERSE's own (central) Supabase project. It is deliberately
-- NOT part of `supabase/templates/user_workspace_template.sql`, so the database
-- a user provisions for themselves never contains another user's credentials.
--
-- Stores the link between authentication users and their own (target) Supabase
-- project credentials. The anon key is AES-256-GCM encrypted by the
-- `store-user-db` Edge Function using ENCRYPTION_KEY; the service-role key is
-- never accepted or stored here.
--
-- Idempotent: safe to re-run from the Supabase SQL Editor.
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

CREATE INDEX IF NOT EXISTS user_database_credentials_user_idx
  ON public.user_database_credentials (central_user_id);

ALTER TABLE public.user_database_credentials ENABLE ROW LEVEL SECURITY;

-- Owners may read their own metadata row (the encrypted key itself is only
-- decrypted server-side by an Edge Function, never returned to other users).
DROP POLICY IF EXISTS "central_db_creds_select_own" ON public.user_database_credentials;
CREATE POLICY "central_db_creds_select_own" ON public.user_database_credentials
  FOR SELECT USING (auth.uid() = central_user_id);

-- Owners may disconnect their workspace. Inserts/updates go through the
-- service-role Edge Function only, which keeps the encryption key server-side.
DROP POLICY IF EXISTS "central_db_creds_delete_own" ON public.user_database_credentials;
CREATE POLICY "central_db_creds_delete_own" ON public.user_database_credentials
  FOR DELETE USING (auth.uid() = central_user_id);
