-- profiles: replace the "everyone can read everything" rule
DROP POLICY IF EXISTS profiles_select_all ON public.profiles;

CREATE POLICY profiles_select_scoped ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR manager_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'cluster_head'::public.app_role))
  );

CREATE INDEX IF NOT EXISTS profiles_manager_id_idx ON public.profiles (manager_id);

-- lending_partners: only active staff holding a role may read
DROP POLICY IF EXISTS partners_select ON public.lending_partners;

CREATE POLICY partners_select_active_staff ON public.lending_partners
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = (select auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.status = 'active'::public.user_status
    )
  );