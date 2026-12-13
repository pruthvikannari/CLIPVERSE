-- ============================================================================
-- CLIPVERSE — Workspace account link (0008)
--
-- The workspace data plane needs an identity inside the user's own Supabase
-- project, because the template's Row Level Security policies are written
-- against `auth.uid()`. When a user links their database, CLIPVERSE creates (or
-- reuses) an account in that project and stores its credentials here, encrypted
-- with ENCRYPTION_KEY, so a second device can sign in silently after the central
-- login.
--
-- Central-only: never part of the user workspace template.
-- Idempotent: safe to re-run from the Supabase SQL Editor.
-- ============================================================================

ALTER TABLE public.user_database_credentials
  ADD COLUMN IF NOT EXISTS workspace_auth_email TEXT,
  ADD COLUMN IF NOT EXISTS workspace_password_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS workspace_user_id UUID,
  ADD COLUMN IF NOT EXISTS workspace_linked_at TIMESTAMPTZ;

COMMENT ON COLUMN public.user_database_credentials.workspace_auth_email IS
  'Email used to sign in to the user''s own Supabase project (auth.users).';
COMMENT ON COLUMN public.user_database_credentials.workspace_password_encrypted IS
  'AES-256-GCM encrypted workspace password. Only returned to the owning user via store-user-db.';
COMMENT ON COLUMN public.user_database_credentials.workspace_user_id IS
  'auth.users.id inside the user''s own Supabase project.';
