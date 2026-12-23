import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BOT_PATTERN =
  /bot|crawl|spider|slurp|curl|wget|python|java\/|okhttp|libwww|httpclient|postman|monitor|preview|facebookexternalhit|whatsapp|telegrambot|discord|twitterbot|linkedinbot|headless|phantom|puppeteer|selenium/i;

const PRIVATE_IP =
  /^(10\.|127\.|0\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|::1|fc|fd|fe80)/i;

function detectDevice(ua: string): string {
  if (/ipad|tablet|playbook|silk|kindle/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return "mobile";
  if (/android/i.test(ua)) return "tablet";
  return "desktop";
}

function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP.test(ip) || ip === "unknown";
}

const BLOCKED_HOSTS = /^(localhost|127\.|0\.0\.0\.0|169\.254\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|\[?::1\]?|metadata\.google\.internal|169\.254\.169\.254)$/i;

function safeDestUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname || BLOCKED_HOSTS.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

// Detects Cloudflare in front of a destination by probing it server-side.
// Never follows redirects and never returns page content to the caller.
async function checkCloudflare(rawUrl: string): Promise<boolean | null> {
  const dest = safeDestUrl(rawUrl);
  if (!dest) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(dest.toString(), {
      method: "HEAD",
      redirect: "manual",
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkChecker/1.0)" },
    });
    clearTimeout(timeout);
    const server = (res.headers.get("server") || "").toLowerCase();
    const cfRay = res.headers.get("cf-ray");
    if (server.includes("cloudflare") || cfRay) return true;
    // Some CF-protected sites answer 403/challenge without clear headers on HEAD;
    // a cf-mitigated or cf-challenge header still proves the front is Cloudflare.
    if (res.headers.get("cf-mitigated") || res.headers.get("cf-challenge")) return true;
    return false;
  } catch {
    return null; // unreachable / timeout — unknown, not "no"
  }
}

interface IpInfo {
  proxy: boolean;
  hosting: boolean;
  isp: string | null;
  country: string | null;
  city: string | null;
}

async function lookupIp(ip: string): Promise<IpInfo | null> {
  if (isPrivateIp(ip)) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,proxy,hosting,isp,country,countryCode,city`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== "success") return null;
    return {
      proxy: Boolean(data.proxy),
      hosting: Boolean(data.hosting),
      isp: typeof data.isp === "string" ? data.isp : null,
      country: typeof data.countryCode === "string" ? data.countryCode : null,
      city: typeof data.city === "string" ? data.city : null,
    };
  } catch {
    return null;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Serves a minimal HTML page carrying the DESTINATION site's Open Graph tags
// (title, description, image). Social crawlers (Facebook, WhatsApp, X...) see
// the destination's preview; human browsers are redirected immediately.
async function servePreview(target: URL, destUrl: string): Promise<Response> {
  const dest = safeDestUrl(destUrl);
  if (!dest) return redirect302(target, destUrl);

  let title = "";
  let description = "";
  let image = "";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(dest.toString(), {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; SharePreview/1.0; +https://bolt.new)",
      },
    });
    clearTimeout(timeout);
    if (res.ok) {
      const html = (await res.text()).slice(0, 200_000);
      const pick = (re: RegExp): string => {
        const m = html.match(re);
        return m ? m[1].trim().slice(0, 300) : "";
      };
      title =
        pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i) ||
        pick(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i) ||
        pick(/<title[^>]*>([^<]*)<\/title>/i);
      description =
        pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ||
        pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
      image =
        pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i) ||
        pick(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/i);
      if (image.startsWith("//")) image = dest.protocol + image;
      else if (image.startsWith("/")) image = dest.origin + image;
      if (!image) {
        const favicon = new URL(dest.origin);
        favicon.pathname = "/favicon.ico";
        image = favicon.toString();
      }
    }
  } catch {
    // preview unavailable; fall through to bare-redirect page
  }

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta property="og:title" content="${escapeHtml(title || dest.hostname)}" />
${description ? `<meta property="og:description" content="${escapeHtml(description)}" />` : ""}
${image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : ""}
<meta property="og:url" content="${escapeHtml(dest.toString())}" />
<meta property="og:type" content="article" />
${image ? `<meta name="twitter:card" content="summary_large_image" />` : ""}
${image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : ""}
<meta http-equiv="refresh" content="0;url=${escapeHtml(dest.toString())}" />
<title>${escapeHtml(title || dest.hostname)}</title>
</head>
<body>
<script>location.replace(${JSON.stringify(dest.toString())});</script>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

function redirect302(target: URL, destUrl: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: destUrl,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(req.url);

  // Standalone check mode: POST /log-visit?check=1 { slug } — used by the UI
  // to (re)run the Cloudflare check for one link on demand.
  if (url.searchParams.get("check") === "1" && req.method === "POST") {
    try {
      let checkBody: Record<string, unknown> | null = null;
      try {
        const parsed = await req.json();
        if (parsed && typeof parsed === "object") checkBody = parsed;
      } catch {
        checkBody = null;
      }
      const checkSlug = typeof checkBody?.slug === "string" ? checkBody.slug.trim() : "";
      if (!checkSlug) {
        return new Response(JSON.stringify({ error: "Missing slug" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const { data: row } = await admin
        .from("tracking_links")
        .select("id, redirect_url")
        .eq("slug", checkSlug)
        .maybeSingle();
      if (!row) {
        return new Response(JSON.stringify({ error: "Unknown link" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const isCf = await checkCloudflare(row.redirect_url);
      if (isCf === null) {
        return new Response(JSON.stringify({ status: "unknown" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await admin
        .from("tracking_links")
        .update({ is_cloudflare: isCf, checked_at: new Date().toISOString() })
        .eq("id", row.id);
      return new Response(JSON.stringify({ status: isCf ? "cloudflare" : "direct" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch {
      return new Response(JSON.stringify({ error: "Something went wrong" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  try {
    let body: unknown = null;
    if (req.method === "POST") {
      try {
        body = await req.json();
      } catch {
        body = null;
      }
    }
    const bodyObj = body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : null;
    const slug = url.searchParams.get("s")?.trim() ||
      (typeof bodyObj?.slug === "string" ? bodyObj.slug.trim() : "") ||
      "";

    if (!slug) {
      return new Response(JSON.stringify({ error: "Missing slug" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: link, error: linkErr } = await supabase
      .from("tracking_links")
      .select("id, redirect_url, is_cloudflare, checked_at")
      .eq("slug", slug)
      .maybeSingle();

    if (linkErr) throw linkErr;
    if (!link) {
      return new Response(JSON.stringify({ error: "Unknown link" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fwd = req.headers.get("x-forwarded-for") || "";
    const ip = fwd.split(",")[0].trim() ||
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const userAgent = req.headers.get("user-agent") || "unknown";
    const headerCountry = req.headers.get("x-country") ||
      req.headers.get("cf-ipcountry") ||
      req.headers.get("x-vercel-ip-country") ||
      null;
    const headerCity = req.headers.get("x-city") || req.headers.get("cf-ipcity") || null;

    // Client-supplied hints from the short-link page. Only free-text fields are
    // accepted here, never the flags (bot/vpn) or device classification.
    const clientHints = bodyObj ?? {};
    const str = (v: unknown, max = 120) =>
      typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

    const geo = await lookupIp(ip);
    const insert = {
      link_id: link.id,
      ip,
      user_agent: userAgent,
      referer: req.headers.get("referer") || req.headers.get("referrer") || null,
      country: headerCountry || geo?.country || null,
      city: headerCity || geo?.city || null,
      device_type: detectDevice(userAgent),
      is_bot: BOT_PATTERN.test(userAgent),
      is_vpn: Boolean(geo && (geo.proxy || geo.hosting)),
      isp: geo?.isp || null,
      destination: link.redirect_url,
      device_model: str(clientHints.device_model),
      screen: str(clientHints.screen, 20),
      language: str(clientHints.language, 35),
      timezone: str(clientHints.timezone, 60),
    };

    const { error: visitErr } = await supabase.from("visits").insert(insert);
    if (visitErr) {
      console.error("visit insert failed:", JSON.stringify(visitErr));
    }

    // Refresh the Cloudflare check in the background if it has never run or
    // is older than 24h, so the stored flag stays reasonably fresh.
    const stale = !link.checked_at ||
      Date.now() - new Date(link.checked_at).getTime() > 24 * 60 * 60 * 1000;
    if (stale) {
      const refresh = (async () => {
        const isCf = await checkCloudflare(link.redirect_url);
        if (isCf !== null) {
          await supabase
            .from("tracking_links")
            .update({ is_cloudflare: isCf, checked_at: new Date().toISOString() })
            .eq("id", link.id);
        }
      })();
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
        EdgeRuntime.waitUntil(refresh);
      }
    }

    if (req.method === "POST") {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Social-network crawlers get an HTML page with the DESTINATION's Open
    // Graph tags, so the shared link previews as the destination site.
    // Everyone else (real visitors) is redirected with no intermediate page.
    const isSocialCrawler = /facebookexternalhit|facebot|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|slackbot|embedly|quora link preview|vkshare|discordapp/i.test(userAgent);
    if (isSocialCrawler) {
      return servePreview(url, link.redirect_url);
    }

    return new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        Location: link.redirect_url,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (_err) {
    return new Response(
      JSON.stringify({ error: "Something went wrong" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
