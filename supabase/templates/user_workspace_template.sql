-- ============================================================================
-- CLIPVERSE — Complete User Workspace Database Template (Zero-CLI)
-- Generated from migrations: 0001_initial_schema.sql, 0002_public_access_and_admin_controls.sql, 0003_free_plan_guardrails.sql, 0004_account_connections.sql, 0005_gameplay_and_performance_scoring.sql, 0006_auth_email_rate_limits.sql
-- Paste into Supabase SQL Editor or auto-provision via CLIPVERSE.
-- ============================================================================

-- >>> 0001_initial_schema.sql
-- ============================================================================
-- CLIPVERSE — Initial PostgreSQL / Supabase Schema, RBAC & RLS Migration
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Profiles & Role-Based Access Control (admin | creator)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('admin', 'creator')),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Security helper: check if current authenticated user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

-- Security helper: check if current authenticated user is active
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
  );
$$;

-- First-admin initialization trigger:
-- Very first user created becomes admin; all subsequent users default to creator.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count INTEGER;
  assigned_role TEXT;
BEGIN
  SELECT COUNT(*) INTO user_count FROM public.profiles;
  IF user_count = 0 THEN
    assigned_role := 'admin';
  ELSE
    assigned_role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'creator');
    IF assigned_role NOT IN ('admin', 'creator') THEN
      assigned_role := 'creator';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, display_name, role, invited_by)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    assigned_role,
    NULLIF(NEW.raw_user_meta_data->>'invited_by', '')::UUID
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-admins from escalating their own role or reactivating themselves
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.is_admin()
     AND current_setting('role', TRUE) <> 'service_role' THEN
    RAISE EXCEPTION 'Only an admin can change user roles or account status';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ----------------------------------------------------------------------------
-- 2. User Settings & Device Tokens (Android Push Notifications)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notify_clip_generated BOOLEAN NOT NULL DEFAULT TRUE,
  notify_clip_published BOOLEAN NOT NULL DEFAULT TRUE,
  notify_viral_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  notify_failures BOOLEAN NOT NULL DEFAULT TRUE,
  notify_daily_summary BOOLEAN NOT NULL DEFAULT FALSE,
  auto_publish BOOLEAN NOT NULL DEFAULT FALSE,
  quality_threshold NUMERIC(3,1) NOT NULL DEFAULT 7.0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.device_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  fcm_token TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, fcm_token)
);

-- ----------------------------------------------------------------------------
-- 3. Video Sources & Discovery Tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.video_sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('youtube_channel', 'twitch_channel', 'direct_url')),
  category TEXT DEFAULT 'gaming',
  keywords TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  auto_discover BOOLEAN NOT NULL DEFAULT TRUE,
  discovery_frequency_hours INTEGER NOT NULL DEFAULT 6 CHECK (discovery_frequency_hours >= 1),
  last_discovered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.discovered_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_id UUID NOT NULL REFERENCES public.video_sources(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  external_video_id TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT,
  duration_seconds INTEGER,
  category TEXT,
  permission_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_processed BOOLEAN NOT NULL DEFAULT FALSE,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, external_video_id)
);

-- ----------------------------------------------------------------------------
-- 4. Modular Clipping Engines Registry
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clipping_engines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  api_status TEXT NOT NULL CHECK (api_status IN ('available', 'manual_only', 'unverified')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  jobs_completed INTEGER NOT NULL DEFAULT 0,
  failures_count INTEGER NOT NULL DEFAULT 0,
  quota_used INTEGER NOT NULL DEFAULT 0,
  quota_limit INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.clipping_engines (id, name, provider, api_status, is_enabled, is_primary, is_fallback, quota_limit)
VALUES
  ('clipverse_native', 'CLIPVERSE Native Engine (FFmpeg + GPT-4o + Whisper)', 'Built-in Cloud Worker', 'available', TRUE, TRUE, FALSE, 1000),
  ('openshorts', 'OpenShorts', 'OpenShorts', 'manual_only', FALSE, FALSE, FALSE, 0),
  ('clipsdk', 'ClipSDK', 'ClipSDK', 'unverified', FALSE, FALSE, FALSE, 0),
  ('cutawan', 'Cutawan', 'Cutawan', 'unverified', FALSE, FALSE, FALSE, 0),
  ('supoclip', 'SupoClip', 'SupoClip', 'unverified', FALSE, FALSE, FALSE, 0)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Processing Jobs & Generated Clips
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.processing_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_id UUID REFERENCES public.video_sources(id) ON DELETE SET NULL,
  source_video_url TEXT NOT NULL,
  source_title TEXT,
  engine TEXT NOT NULL DEFAULT 'clipverse_native',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  clips_generated INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  locked_by TEXT,
  locked_at TIMESTAMPTZ,
  idempotency_key TEXT UNIQUE,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON public.processing_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_owner ON public.processing_jobs(owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.clips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES public.processing_jobs(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  storage_url TEXT NOT NULL,
  thumbnail_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  hook_score NUMERIC(4,2) NOT NULL DEFAULT 0,
  virality_score NUMERIC(4,2) NOT NULL DEFAULT 0,
  has_captions BOOLEAN NOT NULL DEFAULT TRUE,
  aspect_ratio TEXT NOT NULL DEFAULT '9:16',
  resolution TEXT NOT NULL DEFAULT '1080x1920',
  file_size_bytes BIGINT,
  content_hash TEXT,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'publishing', 'published', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clips_owner_status ON public.clips(owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_content_hash ON public.clips(content_hash);

-- ----------------------------------------------------------------------------
-- 6. Social Accounts, Publishing Queue & Analytics
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.social_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube_shorts', 'tiktok', 'instagram_reels', 'facebook_reels')),
  account_name TEXT NOT NULL,
  account_id TEXT NOT NULL,
  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  permissions_granted TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, platform, account_id)
);

CREATE TABLE IF NOT EXISTS public.publishing_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clip_id UUID NOT NULL REFERENCES public.clips(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube_shorts', 'tiktok', 'instagram_reels', 'facebook_reels')),
  social_account_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'publishing', 'published', 'failed')),
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  platform_post_id TEXT,
  caption TEXT,
  hashtags TEXT[] DEFAULT '{}',
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publishing_jobs_status ON public.publishing_jobs(status, scheduled_at);

CREATE TABLE IF NOT EXISTS public.clip_analytics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clip_id UUID NOT NULL REFERENCES public.clips(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  likes BIGINT NOT NULL DEFAULT 0,
  comments BIGINT NOT NULL DEFAULT 0,
  shares BIGINT NOT NULL DEFAULT 0,
  watch_time_seconds BIGINT NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. Notifications, Encrypted Credentials Vault, Audit Logs & System Status
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);

-- Strictly backend-only encrypted credential vault (accessed via Edge Functions service_role)
CREATE TABLE IF NOT EXISTS public.service_credentials (
  key_name TEXT PRIMARY KEY,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  encrypted_value TEXT NOT NULL,
  masked_preview TEXT NOT NULL,
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  last_tested_at TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_table TEXT,
  target_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.worker_heartbeats (
  worker_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'online',
  active_jobs INTEGER NOT NULL DEFAULT 0,
  cpu_percent NUMERIC(5,2),
  memory_mb INTEGER,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.system_config (key, value) VALUES
  ('spending_limit_usd_monthly', '{"limit": 25, "warn_at": 20}'::jsonb),
  ('max_concurrent_jobs', '{"max": 3}'::jsonb),
  ('retention_days', '{"temp_source_days": 7, "clips_days": 90}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovered_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clipping_engines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publishing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clip_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_heartbeats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "profiles_update" ON public.profiles FOR UPDATE
  USING ((auth.uid() = id AND public.is_active_user()) OR public.is_admin());

-- User settings & device tokens
CREATE POLICY "user_settings_all" ON public.user_settings FOR ALL
  USING (auth.uid() = user_id AND public.is_active_user())
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

CREATE POLICY "device_tokens_all" ON public.device_tokens FOR ALL
  USING (auth.uid() = user_id AND public.is_active_user())
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

-- Video sources
CREATE POLICY "video_sources_all" ON public.video_sources FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Discovered videos
CREATE POLICY "discovered_videos_all" ON public.discovered_videos FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Clipping engines (read by active users, write by admin only)
CREATE POLICY "clipping_engines_select" ON public.clipping_engines FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "clipping_engines_admin" ON public.clipping_engines FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Processing jobs
CREATE POLICY "processing_jobs_all" ON public.processing_jobs FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Clips
CREATE POLICY "clips_all" ON public.clips FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Social accounts (creator manages own; admin oversees)
CREATE POLICY "social_accounts_all" ON public.social_accounts FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Publishing jobs
CREATE POLICY "publishing_jobs_all" ON public.publishing_jobs FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Analytics
CREATE POLICY "clip_analytics_select" ON public.clip_analytics FOR SELECT
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_admin());

-- Notifications
CREATE POLICY "notifications_user" ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

-- Service credentials: ZERO direct client access (Edge Functions use service_role bypassing RLS)
CREATE POLICY "service_credentials_deny_all" ON public.service_credentials FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

-- Audit logs: Admin read only
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs FOR SELECT
  USING (public.is_admin());

-- Worker heartbeats & system config
CREATE POLICY "worker_heartbeats_select" ON public.worker_heartbeats FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "system_config_select" ON public.system_config FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "system_config_admin" ON public.system_config FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 9. Storage Bucket & Policies (Private clip storage with signed URLs)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('clipverse-media', 'clipverse-media', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "media_owner_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clipverse-media'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

CREATE POLICY "media_owner_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'clipverse-media'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );


-- >>> 0002_public_access_and_admin_controls.sql
-- ============================================================================
-- CLIPVERSE — 0002: Public signup, hardened role assignment, admin revocation
--                  and per-user usage analytics
-- ============================================================================
-- Run this AFTER 0001_initial_schema.sql.
--
-- Why this migration exists:
--   1. CLIPVERSE is now publicly available (open signup), so the previous
--      `handle_new_user()` trigger became a privilege-escalation hole: it read
--      `raw_user_meta_data->>'role'` from a value the CLIENT controls, meaning
--      anyone could POST {"data":{"role":"admin"}} to /auth/v1/signup and
--      self-promote. Role assignment is now server-side only.
--   2. The old "first profile becomes admin" rule re-armed itself after
--      the profiles table was emptied (delete every user -> next registrant is
--      admin). A one-shot `bootstrap_admin` marker now makes it happen once.
--   3. Admin needs to revoke access at any time and see per-user usage.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Platform settings: one-shot bootstrap bookkeeping (Admin only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_settings_admin" ON public.platform_settings;
CREATE POLICY "platform_settings_admin" ON public.platform_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. Suspension audit columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

-- ----------------------------------------------------------------------------
-- 3. Hardened user provisioning (server-side role assignment only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_admin    BOOLEAN;
  v_bootstrapped BOOLEAN;
  v_bootstrap_id UUID;
  v_role         TEXT := 'creator';
  v_email        TEXT;
  v_invited_by   TEXT;
BEGIN
  v_email := COALESCE(NEW.email, NEW.id::text || '@unknown.local');

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') INTO v_has_admin;
  SELECT EXISTS (SELECT 1 FROM public.platform_settings WHERE key = 'bootstrap_admin') INTO v_bootstrapped;

  IF NOT v_has_admin AND NOT v_bootstrapped THEN
    -- INSERT is atomic: under concurrent signups only one caller wins the row,
    -- so exactly one user becomes the bootstrap Admin.
    INSERT INTO public.platform_settings (key, value)
    VALUES (
      'bootstrap_admin',
      jsonb_build_object('user_id', NEW.id, 'email', v_email, 'granted_at', now())
    )
    ON CONFLICT (key) DO NOTHING;

    SELECT (value->>'user_id')::uuid INTO v_bootstrap_id
    FROM public.platform_settings WHERE key = 'bootstrap_admin';

    IF v_bootstrap_id = NEW.id THEN
      v_role := 'admin';
    END IF;
  END IF;

  -- Client-supplied `role` metadata is deliberately IGNORED. Privileged roles are
  -- granted only by service-role code (Edge Functions) after the row exists.
  v_invited_by := NEW.raw_user_meta_data->>'invited_by';

  INSERT INTO public.profiles (id, email, display_name, role, invited_by)
  VALUES (
    NEW.id,
    v_email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), split_part(v_email, '@', 1)),
    v_role,
    CASE WHEN v_invited_by ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
         THEN v_invited_by::uuid ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Guard rails: only Admin (or service role) may change role/status,
--    the last active Admin cannot be removed, and changes are audited.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_service_role BOOLEAN := COALESCE(current_setting('role', TRUE), '') = 'service_role';
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF NOT (public.is_admin() OR v_is_service_role) THEN
      RAISE EXCEPTION 'Only an admin can change user roles or account status';
    END IF;

    -- Never allow the platform to be locked out of its own administration.
    IF (OLD.role = 'admin' AND OLD.is_active)
       AND (NEW.role <> 'admin' OR NEW.is_active = FALSE) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id <> OLD.id AND role = 'admin' AND is_active
      ) THEN
        RAISE EXCEPTION 'Cannot deactivate or demote the last active Admin';
      END IF;
    END IF;

    -- Access revocation metadata stays consistent with is_active.
    IF NEW.is_active = FALSE AND OLD.is_active = TRUE THEN
      NEW.suspended_at := COALESCE(NEW.suspended_at, NOW());
    ELSIF NEW.is_active = TRUE AND OLD.is_active = FALSE THEN
      NEW.suspended_at := NULL;
      NEW.suspended_reason := NULL;
    END IF;

    INSERT INTO public.audit_logs (actor_id, action, target_table, target_id, metadata)
    VALUES (
      auth.uid(),
      CASE WHEN NEW.is_active = FALSE AND OLD.is_active = TRUE THEN 'user.suspended'
           WHEN NEW.is_active = TRUE AND OLD.is_active = FALSE THEN 'user.reactivated'
           WHEN NEW.role IS DISTINCT FROM OLD.role THEN 'user.role_changed'
           ELSE 'user.updated' END,
      'profiles',
      NEW.id::text,
      jsonb_build_object(
        'from_role', OLD.role, 'to_role', NEW.role,
        'from_active', OLD.is_active, 'to_active', NEW.is_active
      )
    );
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ----------------------------------------------------------------------------
-- 5. Revoked users must lose EVERYTHING, not just the owner-scoped tables.
--    (notifications and storage previously ignored is_active)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "notifications_user" ON public.notifications;
CREATE POLICY "notifications_user" ON public.notifications FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS "notifications_update" ON public.notifications;
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS "media_owner_read" ON storage.objects;
CREATE POLICY "media_owner_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clipverse-media'
    AND (
      (auth.uid()::text = (storage.foldername(name))[1] AND public.is_active_user())
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "media_owner_insert" ON storage.objects;
CREATE POLICY "media_owner_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'clipverse-media'
    AND (
      (auth.uid()::text = (storage.foldername(name))[1] AND public.is_active_user())
      OR public.is_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Admin usage reporting.
--    Returns aggregate counts only: total clips generated, jobs, published
--    clips, and a per-PLATFORM breakdown. Social account identities, handles,
--    and tokens are never exposed by this function.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_user_usage()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  role TEXT,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  jobs_total BIGINT,
  jobs_completed BIGINT,
  jobs_failed BIGINT,
  clips_total BIGINT,
  published_total BIGINT,
  youtube_shorts BIGINT,
  tiktok BIGINT,
  instagram_reels BIGINT,
  facebook_reels BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.is_active,
    p.created_at,
    u.last_sign_in_at,
    COALESCE(j.jobs_total, 0),
    COALESCE(j.jobs_completed, 0),
    COALESCE(j.jobs_failed, 0),
    COALESCE(c.clips_total, 0),
    COALESCE(pub.published_total, 0),
    COALESCE(pub.youtube_shorts, 0),
    COALESCE(pub.tiktok, 0),
    COALESCE(pub.instagram_reels, 0),
    COALESCE(pub.facebook_reels, 0)
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) AS jobs_total,
           COUNT(*) FILTER (WHERE status = 'completed') AS jobs_completed,
           COUNT(*) FILTER (WHERE status = 'failed') AS jobs_failed
    FROM public.processing_jobs
    GROUP BY owner_id
  ) j ON j.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id, COUNT(*) AS clips_total
    FROM public.clips
    GROUP BY owner_id
  ) c ON c.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) FILTER (WHERE status = 'published') AS published_total,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'youtube_shorts') AS youtube_shorts,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'tiktok') AS tiktok,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'instagram_reels') AS instagram_reels,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'facebook_reels') AS facebook_reels
    FROM public.publishing_jobs
    GROUP BY owner_id
  ) pub ON pub.owner_id = p.id
  -- Defense in depth: the caller must be an active Admin, even if a
  -- future RPC grant is loosened by mistake.
  WHERE public.is_admin()
  ORDER BY COALESCE(c.clips_total, 0) DESC, p.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.admin_user_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_user_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Platform-wide totals for the Admin dashboard (single round trip)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_platform_totals()
RETURNS TABLE (
  total_users BIGINT,
  active_users BIGINT,
  total_clips BIGINT,
  total_published BIGINT,
  youtube_shorts BIGINT,
  tiktok BIGINT,
  instagram_reels BIGINT,
  facebook_reels BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.profiles),
    (SELECT COUNT(*) FROM public.profiles WHERE is_active),
    (SELECT COUNT(*) FROM public.clips),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'youtube_shorts'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'tiktok'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'instagram_reels'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'facebook_reels')
  WHERE public.is_admin();
$$;

REVOKE ALL ON FUNCTION public.admin_platform_totals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_platform_totals() TO authenticated;


-- >>> 0003_free_plan_guardrails.sql
-- ============================================================================
-- CLIPVERSE — 0003: Supabase Free-plan guardrails
-- ============================================================================
-- Run this AFTER 0002_public_access_and_admin_controls.sql.
--
-- The Free plan gives 500 MB of database, 1 GB of file storage, 50 MB max
-- upload and no automatic backups. A single 1080p clip library will hit 1 GB
-- in a few dozen clips, and Supabase does not bill the overage on Free — it
-- restricts the project. So this migration makes the limits explicit instead
-- of letting the project fail in production:
--
--   1. The media bucket rejects uploads above 50 MB (Free's hard ceiling).
--   2. A quota trigger rejects an upload BEFORE the project exceeds the
--      storage allowance, with an actionable error message.
--   3. Retention settings live in platform_settings and are enforced by the
--      worker, which deletes media files but keeps the clip/analytics row.
--   4. Admin can see storage usage per user, in the same report that
--      already shows clip and platform counts.
--
-- Nothing here needs a paid feature: no pg_cron, no pg_net, no Vault, no
-- image transformations, no branching, no PITR.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Media bucket: enforce Free-plan upload ceiling
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET file_size_limit = 52428800, -- 50 MB, the Free plan maximum per file
    allowed_mime_types = ARRAY['video/mp4', 'image/jpeg', 'image/png']
WHERE id = 'clipverse-media';

-- ----------------------------------------------------------------------------
-- 2. Free-plan defaults (Admin can change them from the dashboard)
-- ----------------------------------------------------------------------------
INSERT INTO public.platform_settings (key, value) VALUES
  ('storage_budget_mb',     '950'::jsonb),
  ('per_user_storage_mb',   '250'::jsonb),
  ('clip_retention_days',   '7'::jsonb),
  ('max_clip_mb',           '40'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.setting_int(p_key TEXT, p_default INTEGER)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT (value #>> '{}')::int FROM public.platform_settings WHERE key = p_key),
    p_default
  );
$$;

REVOKE ALL ON FUNCTION public.setting_int(TEXT, INTEGER) FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 3. Clip media bookkeeping
--    storage_url is a signed URL (or a bare path on older rows), which makes
--    bulk deletion impossible. Store the object path explicitly from now on.
-- ----------------------------------------------------------------------------
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS thumbnail_storage_path TEXT;
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS media_purged_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_clips_retention
  ON public.clips (created_at)
  WHERE media_purged_at IS NULL;

-- ----------------------------------------------------------------------------
-- 4. Hard storage quota, enforced at INSERT time.
--    This has to be a trigger rather than a scheduled job: on Free, going over
--    the allowance restricts the whole project, so the write must fail first.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_storage_quota()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_size_bytes  BIGINT := COALESCE((NEW.metadata->>'size')::bigint, 0);
  v_user_id     TEXT := (storage.foldername(NEW.name))[1];
  v_budget      BIGINT := public.setting_int('storage_budget_mb', 950)::bigint * 1024 * 1024;
  v_user_budget BIGINT := public.setting_int('per_user_storage_mb', 250)::bigint * 1024 * 1024;
  v_total       BIGINT;
  v_user_total  BIGINT;
BEGIN
  IF NEW.bucket_id <> 'clipverse-media' THEN
    RETURN NEW;
  END IF;

  -- Zero-byte / unknown size uploads are allowed; they cost nothing and the
  -- bucket-level 50 MB limit still applies.
  IF v_size_bytes <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)
    INTO v_total
  FROM storage.objects
  WHERE bucket_id = 'clipverse-media';

  IF v_total + v_size_bytes > v_budget THEN
    RAISE EXCEPTION
      'CLIPVERSE storage is full (% of % MB used). Delete clips from the library or lower clip_retention_days in platform_settings.',
      round(v_total / 1048576.0), v_budget / 1048576
      USING ERRCODE = 'P0001';
  END IF;

  IF v_user_id IS NOT NULL AND v_user_id <> '' THEN
    SELECT COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)
      INTO v_user_total
    FROM storage.objects
    WHERE bucket_id = 'clipverse-media'
      AND (storage.foldername(name))[1] = v_user_id;

    IF v_user_total + v_size_bytes > v_user_budget THEN
      RAISE EXCEPTION
        'This account has used % of its % MB clip storage. Delete older clips to free space.',
        round(v_user_total / 1048576.0), v_user_budget / 1048576
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_storage_quota ON storage.objects;
CREATE TRIGGER trg_enforce_storage_quota
  BEFORE INSERT ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_storage_quota();

-- ----------------------------------------------------------------------------
-- 5. Admin storage report (aggregate bytes, no file names)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_storage_usage()
RETURNS TABLE (
  used_bytes BIGINT,
  budget_bytes BIGINT,
  object_count BIGINT,
  retention_days INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COALESCE(SUM(COALESCE((o.metadata->>'size')::bigint, 0)), 0),
    public.setting_int('storage_budget_mb', 950)::bigint * 1024 * 1024,
    COUNT(o.id),
    public.setting_int('clip_retention_days', 7)
  FROM storage.objects o
  WHERE o.bucket_id = 'clipverse-media'
  HAVING public.is_admin();
$$;

REVOKE ALL ON FUNCTION public.admin_storage_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_storage_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Per-user report gains storage_bytes. The return type changes, so the
--    function must be dropped rather than replaced.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_user_usage();

CREATE FUNCTION public.admin_user_usage()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  role TEXT,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  jobs_total BIGINT,
  jobs_completed BIGINT,
  jobs_failed BIGINT,
  clips_total BIGINT,
  published_total BIGINT,
  storage_bytes BIGINT,
  youtube_shorts BIGINT,
  tiktok BIGINT,
  instagram_reels BIGINT,
  facebook_reels BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.is_active,
    p.created_at,
    u.last_sign_in_at,
    COALESCE(j.jobs_total, 0),
    COALESCE(j.jobs_completed, 0),
    COALESCE(j.jobs_failed, 0),
    COALESCE(c.clips_total, 0),
    COALESCE(pub.published_total, 0),
    COALESCE(s.used_bytes, 0),
    COALESCE(pub.youtube_shorts, 0),
    COALESCE(pub.tiktok, 0),
    COALESCE(pub.instagram_reels, 0),
    COALESCE(pub.facebook_reels, 0)
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) AS jobs_total,
           COUNT(*) FILTER (WHERE status = 'completed') AS jobs_completed,
           COUNT(*) FILTER (WHERE status = 'failed') AS jobs_failed
    FROM public.processing_jobs
    GROUP BY owner_id
  ) j ON j.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id, COUNT(*) AS clips_total
    FROM public.clips
    GROUP BY owner_id
  ) c ON c.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) FILTER (WHERE status = 'published') AS published_total,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'youtube_shorts') AS youtube_shorts,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'tiktok') AS tiktok,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'instagram_reels') AS instagram_reels,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'facebook_reels') AS facebook_reels
    FROM public.publishing_jobs
    GROUP BY owner_id
  ) pub ON pub.owner_id = p.id
  -- Media is stored as "<user_id>/clips/..." and "<user_id>/thumbs/...".
  LEFT JOIN (
    SELECT (storage.foldername(name))[1]::uuid AS owner_id,
           COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0) AS used_bytes
    FROM storage.objects
    WHERE bucket_id = 'clipverse-media'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    GROUP BY 1
  ) s ON s.owner_id = p.id
  WHERE public.is_admin()
  ORDER BY COALESCE(c.clips_total, 0) DESC, p.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.admin_user_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_user_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Database-side housekeeping for the 500 MB quota.
--    Deletes only low-value history; clips, jobs and analytics are untouched.
--    Called by the worker (service role), so it needs no pg_cron.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.housekeeping()
RETURNS TABLE (notifications_deleted BIGINT, audit_entries_deleted BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM public.notifications WHERE created_at < NOW() - INTERVAL '30 days';
  GET DIAGNOSTICS notifications_deleted = ROW_COUNT;

  DELETE FROM public.audit_logs WHERE created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS audit_entries_deleted = ROW_COUNT;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.housekeeping() FROM PUBLIC;


-- >>> 0004_account_connections.sql
-- ============================================================================
-- CLIPVERSE — 0004: per-account workspace connection
-- ============================================================================
-- Why this exists
--   Users can sign in with Google, GitHub, a guest (anonymous) session, or
--   email. The Supabase project URL + anon key they connected with should
--   belong to that account instead of floating in device storage only, so:
--     - Account settings can show which workspace the account belongs to.
--     - Signing in on a second device has a server-side record to display.
--
-- Security notes
--   - The anon key is a PUBLISHABLE key by design; it is never the service key.
--   - Row Level Security keeps every row readable and writable only by its owner
--     (auth.uid()), including guest sessions.
--   - This table is never exposed to the worker or to admins; it only backs the
--     Account panel in the app.
--
-- Run this after 0003. It is idempotent and safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_connections (
  user_id     UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_url TEXT NOT NULL CHECK (length(project_url) BETWEEN 8 AND 300 AND project_url LIKE 'https://%'),
  anon_key    TEXT NOT NULL CHECK (length(anon_key) BETWEEN 20 AND 4000),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_connections_own" ON public.user_connections;
CREATE POLICY "user_connections_own" ON public.user_connections FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Friendlier profile names for OAuth and guest accounts
-- ----------------------------------------------------------------------------
-- Google/GitHub return `full_name`/`name` and `avatar_url`, while anonymous
-- sessions have no email at all. The previous version would greet an OAuth user
-- by their email prefix and a guest by a UUID. Role assignment is unchanged and
-- still ignores client-supplied metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_admin    BOOLEAN;
  v_bootstrapped BOOLEAN;
  v_bootstrap_id UUID;
  v_role         TEXT := 'creator';
  v_email        TEXT;
  v_display      TEXT;
  v_avatar       TEXT;
  v_invited_by   TEXT;
  v_meta         JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  v_email := COALESCE(NULLIF(NEW.email, ''), NEW.id::text || '@guest.local');

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') INTO v_has_admin;
  SELECT EXISTS (SELECT 1 FROM public.platform_settings WHERE key = 'bootstrap_admin') INTO v_bootstrapped;

  IF NOT v_has_admin AND NOT v_bootstrapped THEN
    -- INSERT is atomic: under concurrent signups only one caller wins the row,
    -- so exactly one user becomes the bootstrap Admin.
    INSERT INTO public.platform_settings (key, value)
    VALUES (
      'bootstrap_admin',
      jsonb_build_object('user_id', NEW.id, 'bootstrapped_at', NOW())
    )
    ON CONFLICT (key) DO NOTHING;

    SELECT (value->>'user_id')::uuid INTO v_bootstrap_id
    FROM public.platform_settings WHERE key = 'bootstrap_admin';

    IF v_bootstrap_id = NEW.id THEN
      v_role := 'admin';
    END IF;
  END IF;

  v_display := COALESCE(
    NULLIF(v_meta->>'display_name', ''),
    NULLIF(v_meta->>'full_name', ''),
    NULLIF(v_meta->>'name', ''),
    CASE WHEN NEW.email IS NULL THEN 'Guest' ELSE split_part(v_email, '@', 1) END
  );

  v_avatar := COALESCE(NULLIF(v_meta->>'avatar_url', ''), NULLIF(v_meta->>'picture', ''));

  -- Client-supplied `role` metadata is deliberately IGNORED. Privileged roles are
  -- granted only by service-role code (Edge Functions) after the row exists.
  v_invited_by := v_meta->>'invited_by';

  INSERT INTO public.profiles (id, email, display_name, role, avatar_url, invited_by)
  VALUES (
    NEW.id,
    v_email,
    v_display,
    v_role,
    v_avatar,
    CASE WHEN v_invited_by ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
         THEN v_invited_by::uuid ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Verification (optional, run manually)
-- ----------------------------------------------------------------------------
-- SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'user_connections';
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'user_connections';


-- >>> 0005_gameplay_and_performance_scoring.sql
-- CLIPVERSE — gameplay jobs and post-publish performance scoring
-- This migration is intentionally workspace-local: each customer applies it
-- to their own Supabase project.

ALTER TABLE public.processing_jobs
  ADD COLUMN IF NOT EXISTS content_mode TEXT NOT NULL DEFAULT 'general'
    CHECK (content_mode IN ('general', 'gaming')),
  ADD COLUMN IF NOT EXISTS game_title TEXT;

ALTER TABLE public.clips
  ADD COLUMN IF NOT EXISTS performance_score NUMERIC(5,2) NOT NULL DEFAULT 0
    CHECK (performance_score >= 0 AND performance_score <= 100),
  ADD COLUMN IF NOT EXISTS performance_scored_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_processing_jobs_content_mode
  ON public.processing_jobs(owner_id, content_mode, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_clip_analytics_clip_recorded
  ON public.clip_analytics(clip_id, recorded_at DESC);

-- Score formula: views (40%), engagement quality (35%), and watch-time
-- retention (25%). It is deliberately bounded to 0–100 and can be recalculated
-- whenever a platform analytics snapshot is inserted or updated.
CREATE OR REPLACE FUNCTION public.recalculate_clip_performance_score(p_clip_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_views NUMERIC := 0;
  v_likes NUMERIC := 0;
  v_comments NUMERIC := 0;
  v_shares NUMERIC := 0;
  v_watch_seconds NUMERIC := 0;
  v_duration NUMERIC := 1;
  v_score NUMERIC := 0;
BEGIN
  SELECT COALESCE(SUM(views), 0), COALESCE(SUM(likes), 0),
         COALESCE(SUM(comments), 0), COALESCE(SUM(shares), 0),
         COALESCE(SUM(watch_time_seconds), 0)
    INTO v_views, v_likes, v_comments, v_shares, v_watch_seconds
  FROM public.clip_analytics
  WHERE clip_id = p_clip_id;

  SELECT GREATEST(duration_seconds, 1) INTO v_duration
  FROM public.clips WHERE id = p_clip_id;

  v_score := LEAST(40, (LN(v_views + 1) / LN(1000001)) * 40)
    + LEAST(35, ((v_likes + (v_comments * 2) + (v_shares * 3)) / GREATEST(v_views, 1)) * 100)
    + LEAST(25, (v_watch_seconds / GREATEST(v_views * v_duration, 1)) * 25);

  UPDATE public.clips
  SET performance_score = ROUND(GREATEST(0, LEAST(100, v_score)), 2),
      performance_scored_at = NOW()
  WHERE id = p_clip_id;

  RETURN ROUND(GREATEST(0, LEAST(100, v_score)), 2);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_recalculate_clip_performance_score()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_clip_performance_score(OLD.clip_id);
    RETURN OLD;
  END IF;

  PERFORM public.recalculate_clip_performance_score(NEW.clip_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clip_analytics_score_refresh ON public.clip_analytics;
CREATE TRIGGER clip_analytics_score_refresh
  AFTER INSERT OR UPDATE OR DELETE ON public.clip_analytics
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalculate_clip_performance_score();


-- >>> 0006_auth_email_rate_limits.sql
-- ============================================================================
-- CLIPVERSE — Auth Email Rate Limiting Migration
-- ============================================================================
-- Creates the auth_email_rate_limits table and an atomic increment/check
-- function to enforce 10 requests per recipient per rolling 24-hour period
-- for authentication emails (password_reset, email_confirmation,
-- email_confirmation_resend).
--
-- Safe to run once per customer-owned Supabase project. Idempotent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Rate-limit table (no raw email addresses stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_email_rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_hash TEXT NOT NULL,
  email_type TEXT NOT NULL CHECK (email_type IN (
    'password_reset',
    'email_confirmation',
    'email_confirmation_resend'
  )),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  window_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  request_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast lookups by recipient + type, and expiry cleanup
CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_recipient_type
  ON public.auth_email_rate_limits(recipient_hash, email_type);
CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_expires_at
  ON public.auth_email_rate_limits(window_expires_at);

-- ----------------------------------------------------------------------------
-- 2. Enable Row Level Security
-- ----------------------------------------------------------------------------
ALTER TABLE public.auth_email_rate_limits ENABLE ROW LEVEL SECURITY;

-- Normal users (authenticated or anonymous) cannot read or change any rows.
-- Only the service_role / Edge Function can access this table.
CREATE POLICY "auth_email_rate_limits_deny_all" ON public.auth_email_rate_limits
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

-- ----------------------------------------------------------------------------
-- 3. Atomic increment / check function
--
-- Called by the auth-email-guard Edge Function (running as service_role).
-- Increments the counter atomically within a rolling 24-hour window.
-- Returns:
--   allowed (boolean) — true if under the 10-request limit
--   request_count (integer) — current count after increment
--   remaining (integer) — requests left in the window
--   retry_after_seconds (integer) — seconds until the window resets (0 if allowed)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_email_rate_limit_check_and_increment(
  p_recipient_hash TEXT,
  p_email_type TEXT
)
RETURNS TABLE (
  allowed BOOLEAN,
  request_count INTEGER,
  remaining INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_started_at TIMESTAMPTZ;
  v_window_expires_at TIMESTAMPTZ;
  v_request_count INTEGER;
  v_limit INTEGER := 10;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  -- Look for an existing window for this recipient + email type
  SELECT window_started_at, window_expires_at, request_count
  INTO v_window_started_at, v_window_expires_at, v_request_count
  FROM public.auth_email_rate_limits
  WHERE recipient_hash = p_recipient_hash
    AND email_type = p_email_type
    AND window_expires_at > v_now
  ORDER BY window_expires_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    -- No active window: create a new one
    INSERT INTO public.auth_email_rate_limits (
      recipient_hash,
      email_type,
      window_started_at,
      window_expires_at,
      request_count,
      created_at,
      updated_at
    ) VALUES (
      p_recipient_hash,
      p_email_type,
      v_now,
      v_now + INTERVAL '24 hours',
      1,
      v_now,
      v_now
    )
    RETURNING request_count INTO v_request_count;

    RETURN QUERY SELECT
      TRUE::BOOLEAN AS allowed,
      1 AS request_count,
      (v_limit - 1) AS remaining,
      0 AS retry_after_seconds;
  ELSE
    -- Active window exists: check if limit reached
    IF v_request_count >= v_limit THEN
      RETURN QUERY SELECT
        FALSE::BOOLEAN AS allowed,
        v_request_count AS request_count,
        0 AS remaining,
        GREATEST(0, EXTRACT(EPOCH FROM (v_window_expires_at - v_now)))::INTEGER AS retry_after_seconds;
    END IF;

    -- Increment atomically
    UPDATE public.auth_email_rate_limits
    SET request_count = request_count + 1,
        updated_at = v_now
    WHERE recipient_hash = p_recipient_hash
      AND email_type = p_email_type
      AND window_expires_at > v_now
    RETURNING request_count INTO v_request_count;

    RETURN QUERY SELECT
      TRUE::BOOLEAN AS allowed,
      v_request_count AS request_count,
      (v_limit - v_request_count) AS remaining,
      0 AS retry_after_seconds;
  END IF;
END;
$$;

-- Restrict function execution to service_role only (Edge Functions)
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM authenticated;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) TO service_role;

-- ----------------------------------------------------------------------------
-- 4. Cleanup helper (optional, for housekeeping)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_email_rate_limit_cleanup_expired()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.auth_email_rate_limits
  WHERE window_expires_at <= NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM authenticated;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_email_rate_limit_cleanup_expired() TO service_role;-- ============================================================================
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
-- ============================================================================
-- Migration 0010: Profile Age (> 12 years) for Demographics
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR age > 12);
