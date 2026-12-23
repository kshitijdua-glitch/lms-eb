-- 1. Staff cannot change protected fields on their own profile
CREATE OR REPLACE FUNCTION public.guard_profile_self_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Backend jobs (no signed-in user) and Data Admins may change anything
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'data_admin'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.manager_id IS DISTINCT FROM OLD.manager_id
     OR NEW.cluster_head_id IS DISTINCT FROM OLD.cluster_head_id
     OR NEW.joined_at IS DISTINCT FROM OLD.joined_at
  THEN
    RAISE EXCEPTION 'Only a Data Admin can change account status, email, joining date or reporting line.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_self_update ON public.profiles;
CREATE TRIGGER trg_guard_profile_self_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_self_update();

-- 2. New sign-ups get a profile but no role until a Data Admin assigns one
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;

  -- Bootstrap: first admin. Everyone else waits for a Data Admin to assign a role.
  IF lower(NEW.email) = 'kshitij.dua@supersourcing.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'data_admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

-- 3. Reference lists: only active staff holding a role may read
DROP POLICY IF EXISTS dispositions_select ON public.dispositions;
CREATE POLICY dispositions_select_active_staff ON public.dispositions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND p.status = 'active'::public.user_status
    )
  );

DROP POLICY IF EXISTS products_select ON public.products;
CREATE POLICY products_select_active_staff ON public.products
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND p.status = 'active'::public.user_status
    )
  );

-- 4. Pin the lookup path of the email queue functions (bodies are already schema-qualified)
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = '';
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = '';
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = '';
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = '';