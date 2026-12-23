/*
# Add visitor detail columns (model, screen, language, timezone)

1. Modified Tables
- `visits` — new columns:
  - `device_model` (text) — phone model when detectable (e.g. "SM-S918B", "Pixel 7",
    "iPhone"). Taken from browser client hints when available, user agent otherwise.
  - `screen` (text) — screen resolution like "390x844", sent by the short-link page.
  - `language` (text) — browser language.
  - `timezone` (text) — visitor timezone (e.g. "Asia/Amman").
2. Security
- No policy changes: existing RLS and grants on `visits` apply unchanged.
- These columns are only written by the edge function (service role), never by clients.
3. Notes
- Link shortening needs no schema change: short links use the site's own domain
  as /?l=<slug>, which lands on a redirect page that posts the enriched payload
  to the tracking function. Direct function hits (bots) keep working via GET.
*/

ALTER TABLE visits ADD COLUMN IF NOT EXISTS device_model text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS screen text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS language text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS timezone text;