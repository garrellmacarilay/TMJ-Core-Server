-- ============================================================================
-- 00003: Add password_changed_at tracking to profiles
-- ============================================================================

-- Add column to track when user last changed their password
-- NULL means they haven't changed it yet (first login)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

-- Add comment for clarity
COMMENT ON COLUMN public.profiles.password_changed_at IS 'Timestamp when user last changed their password. NULL indicates first login with issued password.';

-- Index for querying users who haven't changed password
CREATE INDEX IF NOT EXISTS idx_profiles_password_changed ON public.profiles(password_changed_at);