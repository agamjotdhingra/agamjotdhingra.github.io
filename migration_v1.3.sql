-- =============================================================================
-- Portfolio v1.3 — Projects & Profile RLS policies
-- Purpose: Guarantee the admin can INSERT / UPDATE / DELETE projects and update
--          the profile, while the public can only read published projects.
--          Without an admin INSERT policy, "Create Project" fails with
--          "new row violates row-level security policy".
-- Safety: Idempotent — safe to run multiple times. No data is modified.
-- Run in: Supabase Dashboard → SQL Editor.
-- =============================================================================

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile  ENABLE ROW LEVEL SECURITY;

-- Make sure new rows get an id and timestamp even if the client omits them.
ALTER TABLE public.projects ALTER COLUMN display_order SET DEFAULT 0;
ALTER TABLE public.projects ALTER COLUMN created_at    SET DEFAULT NOW();

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published projects" ON public.projects;
CREATE POLICY "Public can view published projects"
  ON public.projects
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Admin exclusive full access to projects" ON public.projects;
CREATE POLICY "Admin exclusive full access to projects"
  ON public.projects
  FOR ALL
  TO authenticated
  USING (auth.uid() = '855f8ee7-54e7-4137-b86a-ad6e1bc53f96'::uuid)
  WITH CHECK (auth.uid() = '855f8ee7-54e7-4137-b86a-ad6e1bc53f96'::uuid);

-- ---------------------------------------------------------------------------
-- profile
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view profile" ON public.profile;
CREATE POLICY "Public can view profile"
  ON public.profile
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin exclusive full access to profile" ON public.profile;
CREATE POLICY "Admin exclusive full access to profile"
  ON public.profile
  FOR ALL
  TO authenticated
  USING (auth.uid() = '855f8ee7-54e7-4137-b86a-ad6e1bc53f96'::uuid)
  WITH CHECK (auth.uid() = '855f8ee7-54e7-4137-b86a-ad6e1bc53f96'::uuid);

-- Table privileges (RLS still applies on top of these).
GRANT SELECT ON public.projects, public.profile TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects, public.profile TO authenticated;

-- Verification
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('projects', 'profile')
ORDER BY tablename, policyname;
