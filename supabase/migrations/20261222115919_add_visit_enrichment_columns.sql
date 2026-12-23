/*
# Enrich visits with device, VPN, bot and destination data

1. Modified Tables
- `visits` — new columns:
  - `device_type` (text) — "mobile", "tablet" or "desktop", detected from the user agent
  - `is_bot` (boolean, default false) — true when the visitor looks like a bot/crawler/tool
  - `is_vpn` (boolean, default false) — true when the IP is a proxy, hosting/VPN or datacenter IP
  - `isp` (text) — internet provider name of the visitor IP
  - `destination` (text) — the URL the visitor was redirected to at visit time
2. Security
- No policy changes: existing RLS and grants on `visits` still apply.
- The edge function writes these columns; anon/frontend only reads them.
3. Notes
- VPN/bot detection is server-side: the edge function queries a geolocation
  API (ip-api.com) for the visitor IP and derives proxy/hosting flags, and
  detects bots from the user agent. Client input is never trusted for flags.
- Existing rows keep working: new columns are nullable or defaulted.
*/

ALTER TABLE visits ADD COLUMN IF NOT EXISTS device_type text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS is_bot boolean NOT NULL DEFAULT false;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS is_vpn boolean NOT NULL DEFAULT false;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS isp text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS destination text;