-- ============================================================================
-- Migration 0010: Profile Age (> 12 years) for Demographics
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR age > 12);
