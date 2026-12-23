/*
# Add Cloudflare detection for tracking link destinations

1. Modified Tables
- `tracking_links` — new columns:
  - `is_cloudflare` (boolean, default false) — true when the destination site
    sits behind Cloudflare (detected server-side from response headers).
  - `checked_at` (timestamptz) — when the Cloudflare check last ran, so the
    result can be refreshed and staleness is visible.
2. Security
- RLS unchanged. The check itself runs in the edge function using the
  service role; the client writes neither column directly. Existing anon
  grants are SELECT/INSERT — the new columns have defaults so INSERT
  continues to work, and is_cloudflare/checked_at are only updated by the
  function's service-role client (bypasses RLS, has all-column grants).
3. Notes
- Detection method: server-side HEAD request to the destination; Cloudflare
  is identified by `server: cloudflare` header or a `cf-ray` header.
- Outbound fetch safety per secure-data-access: only http/https schemes are
  allowed, the hostname is validated, private/loopback/link-local IPs and
  cloud-metadata hostnames are rejected before fetching, redirects are not
  followed (fetch with redirect: 'manual'), and the request has a timeout.
*/

ALTER TABLE tracking_links ADD COLUMN IF NOT EXISTS is_cloudflare boolean NOT NULL DEFAULT false;
ALTER TABLE tracking_links ADD COLUMN IF NOT EXISTS checked_at timestamptz;