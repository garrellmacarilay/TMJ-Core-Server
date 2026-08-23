-- Initial Schema Migration for TMJ-Core
-- Applied via Supabase MCP: 2026-08-23
-- Project: TMJ_Core (uglqkrgqtjmkrmqvzfez)

-- =============================================================
-- Extensions
-- =============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================
-- Table: test_connection
-- Purpose: Verify Supabase connectivity from server and client
-- =============================================================

CREATE TABLE IF NOT EXISTS public.test_connection (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.test_connection ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'test_connection' AND policyname = 'Allow anonymous read access'
  ) THEN
    CREATE POLICY "Allow anonymous read access" ON public.test_connection
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'test_connection' AND policyname = 'Allow anonymous insert access'
  ) THEN
    CREATE POLICY "Allow anonymous insert access" ON public.test_connection
      FOR INSERT WITH CHECK (true);
  END IF;
END
$$;

-- =============================================================
-- Seed Data
-- =============================================================

INSERT INTO public.test_connection (message)
SELECT 'Supabase connected successfully!'
WHERE NOT EXISTS (SELECT 1 FROM public.test_connection);
