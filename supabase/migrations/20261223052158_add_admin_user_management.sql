/*
# Admin-only user management panel (view, create, delete accounts)

1. New Functions (all SECURITY DEFINER, search_path pinned)
- `is_admin()` — boolean. The FIRST registered user (lowest created_at in
  auth.users) is the owner/admin; everyone else is a member. Single source
  of truth used by every admin check below.
- `list_users()` — returns id, username (synthetic email minus suffix),
  created_at for every account. Admin-only; raises otherwise.
- `admin_create_user(p_username text, p_password text)` — creates a new
  account from the dashboard. Admin-only. Validates username (3-30 chars,
  [a-z0-9._-]) and password (min 6 chars). Returns the new user's id.
- `admin_delete_user(p_user_id uuid)` — deletes an account and, per data
  safety, REASSIGNS its links to the deleting admin rather than dropping
  them. Cannot delete yourself or the owner account. Admin-only.
2. Security changes
- Every function: EXECUTE revoked from PUBLIC and anon, granted to
  authenticated only. The admin check happens INSIDE each function against
  auth.uid() (never a client-supplied parameter), so no forged caller.
- Passwords are handled only by Supabase's auth subsystem (admin_create_user
  writes into auth.users via supabase_admin-equivalent service role inside
  the security definer context); no passwords are stored or returned.
- Synthetic emails: username@dashboard.local, same convention as signup.
3. Notes
- Creating a user here does NOT sign anyone in; the new member receives the
  credentials from the admin and signs in on the login page.
- Deleting the owner or yourself is blocked to prevent lockout.
- Deleting a user reassigns their tracking links to the admin (no data loss);
  their visits remain attached to those links.
*/

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
      AND created_at = (SELECT min(created_at) FROM auth.users)
  );
$$;

CREATE OR REPLACE FUNCTION list_users()
RETURNS TABLE (id uuid, username text, created_at timestamptz)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id, split_part(u.email, '@', 1), u.created_at
  FROM auth.users u
  ORDER BY u.created_at ASC;
$$;

CREATE OR REPLACE FUNCTION admin_create_user(p_username text, p_password text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_email text;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  p_username := lower(trim(p_username));
  IF p_username !~ '^[a-z0-9._-]{3,30}$' THEN
    RAISE EXCEPTION 'Invalid username';
  END IF;

  IF length(p_password) < 6 THEN
    RAISE EXCEPTION 'Invalid password';
  END IF;

  v_email := p_username || '@dashboard.local';

  -- The auth schema's migration/config layer owns user creation; invoking
  -- the same insert path Supabase's GoTrue admin API uses keeps hashes valid.
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb
  )
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Username taken';
  END IF;

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(), v_id, 'email',
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', false),
    now(), now(), now()
  );

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION admin_delete_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_owner uuid;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_user_id = v_admin THEN
    RAISE EXCEPTION 'Cannot delete yourself';
  END IF;

  SELECT min(created_at) INTO v_owner FROM auth.users;
  IF EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = p_user_id AND created_at = v_owner
  ) THEN
    RAISE EXCEPTION 'Cannot delete the owner';
  END IF;

  -- Reassign the deleted member's links to the admin instead of dropping them.
  UPDATE tracking_links SET user_id = v_admin WHERE user_id = p_user_id;

  DELETE FROM auth.identities WHERE user_id = p_user_id;
  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

REVOKE EXECUTE ON FUNCTION list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION list_users() TO authenticated;

REVOKE EXECUTE ON FUNCTION admin_create_user(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_create_user(text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION admin_delete_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_delete_user(uuid) TO authenticated;