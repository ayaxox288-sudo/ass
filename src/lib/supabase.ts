import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const TRACKER_FUNCTION_URL = `${supabaseUrl.replace(
  /\/$/,
  ''
)}/functions/v1/log-visit`;

export const SITE_URL = window.location.origin.replace(/\/$/, '');

export function buildTrackingUrl(slug: string): string {
  return `${SITE_URL}/?l=${encodeURIComponent(slug)}`;
}

export interface TrackingLink {
  id: string;
  slug: string;
  title: string;
  redirect_url: string;
  is_cloudflare: boolean | null;
  checked_at: string | null;
  created_at: string;
}

export interface Visit {
  id: string;
  link_id: string;
  ip: string | null;
  user_agent: string | null;
  referer: string | null;
  country: string | null;
  city: string | null;
  device_type: string | null;
  is_bot: boolean | null;
  is_vpn: boolean | null;
  isp: string | null;
  destination: string | null;
  device_model: string | null;
  screen: string | null;
  language: string | null;
  timezone: string | null;
  created_at: string;
}

export const DEVICE_LABELS: Record<string, string> = {
  mobile: 'هاتف',
  tablet: 'جهاز لوحي',
  desktop: 'حاسوب',
};

export function parseUserAgent(ua: string | null): { browser: string; os: string } {
  if (!ua) return { browser: 'غير معروف', os: 'غير معروف' };
  let browser = 'غير معروف';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/bot|crawler|spider|curl|wget|postman/i.test(ua)) browser = 'روبوت / أداة';

  let os = 'غير معروف';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac os|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { browser, os };
}

export function destinationHost(url: string | null): string {
  if (!url) return 'غير معروف';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
