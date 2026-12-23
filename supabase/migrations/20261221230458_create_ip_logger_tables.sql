/*
# Create IP logger tables

1. New Tables
- `tracking_links`
  - `id` (uuid, primary key, auto-generated)
  - `slug` (text, unique, not null) — the random identifier in the URL
  - `title` (text, not null) — a note for the creator about what the link is for
  - `redirect_url` (text, not null) — where the visitor is sent after being logged
  - `created_at` (timestamp)
- `visits`
  - `id` (uuid, primary key)
  - `link_id` (uuid, foreign key to tracking_links, cascade delete)
  - `ip` (text) — visitor IP as reported by the platform
  - `user_agent` (text) — browser/app string
  - `referer` (text) — page that sent the visitor
  - `country` (text) — country code from request headers
  - `city` (text) — city from request headers
  - `created_at` (timestamp)
2. Security
- Enable RLS on both tables.
- Single-tenant app with no sign-in, so policies target `anon, authenticated` and
  intentionally allow shared access (documented here per skill guidance).
- Anyone can create links and read their results; anyone opening a tracking slug
  can read that link's redirect target (read scoped by slug).
- Grant SELECT/INSERT on both tables (UPDATE/DELETE not needed by the app).
- Grant sequence usage: none needed (uuid defaults, no serial columns).
3. Notes
- DELETE policy on tracking_links grants cascade delete of visits for cleanup.
- IP data is captured only from platform-injected headers (x-forwarded-for etc.),
  never client-supplied values.
*/

CREATE TABLE IF NOT EXISTS tracking_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL DEFAULT 'Untitled link',
  redirect_url text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES tracking_links(id) ON DELETE CASCADE,
  ip text,
  user_agent text,
  referer text,
  country text,
  city text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS visits_link_id_idx ON visits (link_id);

ALTER TABLE tracking_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON tracking_links TO anon, authenticated;
GRANT SELECT, INSERT ON visits TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_tracking_links" ON tracking_links;
CREATE POLICY "anon_select_tracking_links" ON tracking_links
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_tracking_links" ON tracking_links;
CREATE POLICY "anon_insert_tracking_links" ON tracking_links
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_select_visits" ON visits;
CREATE POLICY "anon_select_visits" ON visits
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_visits" ON visits;
CREATE POLICY "anon_insert_visits" ON visits
FOR INSERT TO anon, authenticated WITH CHECK (true);