# Project memory

## Product intent & audience

- Arabic-language RTL web app cloning IPLogger functionality: users create tracking links that log visitor data and silently redirect visitors to the destination URL.
- Core flows: generate tracking link (destination URL + optional name), live-updating results dashboard per link ("روابطي" list), copy/delete link, "how it works" section, legal/responsible-use disclaimer.
- Visitor data collected: IP, device/browser, device model, screen resolution, browser language, timezone, country/city, referrer, timestamp, destination domain.
- Short-link format: `site.com/?l=abc123xy` on the app's own domain; intermediate page shows "جارٍ تحويلك..." while collecting visitor data before redirect.
- Authentication added: admin account exists (username `abokkip`-style unique handle; password stored securely in the auth system — never record credentials in memory). The first registered account automatically becomes the "owner/admin".
- Admin has full control: view/create/delete any account, plus an "إدارة الحسابات" panel; login screen gates the dashboard.
- Audience: Arabic-speaking users wanting link tracking/visit analytics.

## Brand personality & voice

- Arabic UI, functional and modern tone; tool-like utility product with subtle responsibility messaging.

## Visual design & UX direction

- Dark, modern aesthetic; Inter font; RTL layout throughout.
- Login screen appears first; dashboard accessible after authentication.
- Visits table rows are expandable (click or chevron) revealing a full details card: ISP, full destination path, and extended visitor data.
- Table includes a destination-domain column (simplified, no "www", e.g. `facebook.com`) with a button to open the full link.
- Print/PDF report automatically includes all extended data fields.
- Cloudflare status surfaced with color-coded badges (orange/green/gray) under the destination link in the details card, with a manual "فحص حالة Cloudflare" button.
- Icons via lucide-react per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Framework: Vite + React; Tailwind CSS; JSX; `@/` path alias; no extra UI/icon packages beyond lucide-react (per `.bolt/prompt`).
- Backend: serverless database — tracked links, logged visits, and auth/accounts tables; tracking function records the visit then redirects immediately.
- Extended visitor data is collected client-side on the short-link page and forwarded to the tracking function via POST.
- Careful with request body consumption: `req.json()` read once, not twice, in the tracking function.
- Geo data depends on platform geo headers — may show "غير معروف" if unavailable.
- Cloudflare detection: server-side check of the destination's response for `server: cloudflare` / `cf-ray` headers; results stored per link, auto-refreshed on first visit if stale (>24h); SSRF guard rejects protected/private network addresses before connecting.
- Auth model: first account in the system becomes owner/admin with full privileges (inherit on first login); credentials handled only via the auth provider / secure environment — never in code or memory.
- Any credentials/keys must live in secure environment variables only — never in code or memory.
- Build passes; end-to-end visit logging tested; live server-side testing blocked by a temporary dev-environment network constraint (same limitation prevented verifying the Cloudflare check against a real target).

## Open questions & assumptions

- Geo header availability still needs re-verification under a different deployment config.
- Cloudflare detection unverified in production due to the temporary dev network constraint.
- Shared "روابطي" view historically assumed single-user/demo usage; now that auth exists, confirm whether link visibility should become per-account scoped.
- Abuse-prevention scope beyond the disclaimer not yet discussed.
- Device model granularity limited to what browsers expose.
- User was advised to change the shared admin password; change-flow not yet built/confirmed.