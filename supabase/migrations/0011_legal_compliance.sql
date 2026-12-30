-- ============================================================================
-- CLIPVERSE — Migration 0011: Legal documents, versioning & consent ledger
-- ============================================================================
-- Purpose:
--   - Catalogue the current versions of the Privacy Policy and Terms &
--     Conditions. Version metadata must match `apps/web/src/lib/legal/config.ts`
--     and `docs/LEGAL_COMPLIANCE.md`.
--   - Record append-only per-user acceptances (user id, document type/version,
--     status, acceptance method and UTC timestamp) for signup, OAuth/guest
--     onboarding and re-acceptance after version updates.
--
-- Security notes:
--   - `user_legal_consents` has SELECT-own and INSERT-own policies only.
--     There is deliberately no UPDATE or DELETE policy for authenticated
--     users, so client-side consent history cannot be tampered with; rows are
--     removed only by account deletion cascade or service_role.
--   - `legal_documents` is publicly readable (legal pages/version display) and
--     writable only by admins (or service_role).
--
-- Safe to run once per central Supabase project. Idempotent; safe to re-run.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. Legal document version catalogue
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legal_documents (
  doc_type      TEXT NOT NULL CHECK (doc_type IN ('privacy_policy', 'terms_conditions')),
  version       TEXT NOT NULL CHECK (length(trim(version)) > 0),
  title         TEXT NOT NULL,
  effective_date DATE NOT NULL,
  is_current    BOOLEAN NOT NULL DEFAULT TRUE,
  summary       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (doc_type, version)
);

-- Exactly one current version per document type.
CREATE UNIQUE INDEX IF NOT EXISTS legal_documents_one_current_idx
  ON public.legal_documents (doc_type)
  WHERE is_current;

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "legal_documents_public_read" ON public.legal_documents;
CREATE POLICY "legal_documents_public_read"
  ON public.legal_documents FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "legal_documents_admin_all" ON public.legal_documents;
CREATE POLICY "legal_documents_admin_all"
  ON public.legal_documents FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Seed version 1.0 (effective 2026-12-30). Matches the web config constants.
INSERT INTO public.legal_documents (doc_type, version, title, effective_date, is_current, summary)
VALUES
  (
    'privacy_policy',
    '1.0',
    'CLIPVERSE Privacy Policy',
    DATE '2026-12-30',
    TRUE,
    'How CLIPVERSE collects, uses, stores, shares and deletes personal data across the web app, Android app, cloud worker and connected services.'
  ),
  (
    'terms_conditions',
    '1.0',
    'CLIPVERSE Terms & Conditions',
    DATE '2026-12-30',
    TRUE,
    'Rules for using CLIPVERSE, including accounts, acceptable use, user content, AI outputs, third-party platforms, liability and governing law.'
  )
ON CONFLICT (doc_type, version) DO UPDATE
  SET title = EXCLUDED.title,
      effective_date = EXCLUDED.effective_date,
      summary = EXCLUDED.summary,
      is_current = TRUE,
      updated_at = NOW();

-- ----------------------------------------------------------------------------
-- 2. Per-user legal acceptance ledger (append-only for users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_legal_consents (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type    TEXT NOT NULL CHECK (doc_type IN ('privacy_policy', 'terms_conditions')),
  doc_version TEXT NOT NULL CHECK (length(trim(doc_version)) > 0),
  status      TEXT NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted')),
  method      TEXT NOT NULL CHECK (
                method IN ('signup_checkbox', 'onboarding_gate', 'reacceptance_gate')
              ),
  -- Stored as timestamptz (UTC instant). Displayed/exported in UTC.
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, doc_type, doc_version)
);

CREATE INDEX IF NOT EXISTS idx_user_legal_consents_user
  ON public.user_legal_consents (user_id, accepted_at DESC);

ALTER TABLE public.user_legal_consents ENABLE ROW LEVEL SECURITY;

-- Owners (including anonymous/guest sessions, which use the authenticated
-- role) can read only their own consent history; admins can read all.
DROP POLICY IF EXISTS "user_legal_consents_select_own" ON public.user_legal_consents;
CREATE POLICY "user_legal_consents_select_own"
  ON public.user_legal_consents FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Owners may append their own acceptance records only while active. The
-- status check constraint keeps records limited to 'accepted'.
DROP POLICY IF EXISTS "user_legal_consents_insert_own" ON public.user_legal_consents;
CREATE POLICY "user_legal_consents_insert_own"
  ON public.user_legal_consents FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'accepted'
    AND public.is_active_user()
  );

-- No UPDATE or DELETE policies are intentionally provided for client roles.
-- Records are immutable from the app and are removed only by ON DELETE CASCADE
-- when the account is deleted (or by service_role maintenance).

-- ----------------------------------------------------------------------------
-- Verification (optional, run manually)
-- ----------------------------------------------------------------------------
-- SELECT doc_type, version, effective_date, is_current FROM public.legal_documents ORDER BY doc_type;
-- SELECT tablename, rowsecurity FROM pg_tables WHERE tablename IN ('legal_documents','user_legal_consents');
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'user_legal_consents';
