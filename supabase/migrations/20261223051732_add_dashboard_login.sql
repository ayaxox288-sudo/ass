/*
# Add dashboard login (accounts) and owner-scoped access

1. Modified Tables
- `tracking_links`
  - new column `user_id` (uuid, nullable, defaults to the signed-in user).
    Nullable so pre-existing demo links stay reachable; new rows always
    get the creator's id from the DEFAULT.
- `visits` — no schema change; access now goes through the parent link's owner.
2. New Functions
- `get_destination(p_slug text)` — SECURITY DEFINER; returns the redirect URL
  for one slug. This is the ONLY way unauthenticated visitors touch links
  (the short-link redirect page needs it). Returns a single value, nothing else.
- `has_users()` — SECURITY DEFINER; true once any account exists, so the UI
  can offer sign-up only for the very first (owner) account.
3. Security changes
- Direct `anon` access to both tables is REVOKED. Anonymous visitors can only
  call `get_destination` (one redirect URL per known slug) and `has_users`.
- `authenticated` users get owner-scoped CRUD on links (own rows, plus the
  legacy rows with user_id IS NULL so existing data stays visible), and
  owner-scoped SELECT on visits through the parent link.
- Every policy targets the right role; no FOR ALL; separate verbs.
- Functions: EXECUTE revoked from PUBLIC, granted explicitly to anon and
  authenticated (they are intentionally public-but-narrow).
4. Notes
- Sign-up/sign-in uses the built-in auth.users (email/password). The username
  typed in the UI maps to a synthetic email address, so no custom auth tables.
- Email confirmation stays off; a successful sign-up returns a session.
*/

ALTER TABLE tracking_links ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid();

DROP POLICY IF EXISTS "anon_select_tracking_links" ON tracking_links;
DROP POLICY IF EXISTS "anon_insert_tracking_links" ON tracking_links;
DROP POLICY IF EXISTS "anon_select_visits" ON visits;
DROP POLICY IF EXISTS "anon_insert_visits" ON visits;

DROP POLICY IF EXISTS "select_own_links" ON tracking_links;
CREATE POLICY "select_own_links" ON tracking_links
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR user_id IS NULL);

DROP POLICY IF EXISTS "insert_own_links" ON tracking_links;
CREATE POLICY "insert_own_links" ON tracking_links
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "update_own_links" ON tracking_links;
CREATE POLICY "update_own_links" ON tracking_links
FOR UPDATE TO authenticated
USING (user_id = auth.uid() OR user_id IS NULL)
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "delete_own_links" ON tracking_links;
CREATE POLICY "delete_own_links" ON tracking_links
FOR DELETE TO authenticated
USING (user_id = auth.uid() OR user_id IS NULL);

DROP POLICY IF EXISTS "select_visits_of_own_links" ON visits;
CREATE POLICY "select_visits_of_own_links" ON visits
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM tracking_links
    WHERE tracking_links.id = visits.link_id
      AND (tracking_links.user_id = auth.uid() OR tracking_links.user_id IS NULL)
  )
);

REVOKE ALL ON tracking_links FROM anon;
REVOKE ALL ON visits FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON tracking_links TO authenticated;
GRANT SELECT ON visits TO authenticated;

CREATE OR REPLACE FUNCTION get_destination(p_slug text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT redirect_url FROM tracking_links WHERE slug = p_slug LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION has_users()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users);
$$;

REVOKE EXECUTE ON FUNCTION get_destination(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_destination(text) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION has_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION has_users() TO anon, authenticated;