CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND created_at = (SELECT min(created_at) FROM auth.users)
  );
$$;

CREATE OR REPLACE FUNCTION public.list_users()
RETURNS TABLE (id uuid, username text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT u.id, split_part(u.email, '@', 1), u.created_at
  FROM auth.users u
  ORDER BY u.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_owner_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_user_id = v_admin THEN
    RAISE EXCEPTION 'Cannot delete yourself';
  END IF;

  SELECT id INTO v_owner_id
  FROM auth.users
  ORDER BY created_at ASC
  LIMIT 1;

  IF p_user_id = v_owner_id THEN
    RAISE EXCEPTION 'Cannot delete the owner';
  END IF;

  UPDATE public.tracking_links SET user_id = v_admin WHERE user_id = p_user_id;

  DELETE FROM auth.identities WHERE user_id = p_user_id;
  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;
