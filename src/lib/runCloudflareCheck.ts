import { supabase, type TrackingLink } from '@/lib/supabase';

export type CfStatus = 'cloudflare' | 'direct' | 'unknown';

const FUNCTION_URL = `${(
  import.meta.env.VITE_SUPABASE_URL as string
).replace(/\/$/, '')}/functions/v1/log-visit?check=1`;

export async function runCloudflareCheck(slug: string): Promise<CfStatus> {
  try {
    const res = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
    });
    if (!res.ok) return 'unknown';
    const data: unknown = await res.json();
    if (
      data &&
      typeof data === 'object' &&
      'status' in data &&
      typeof (data as { status: unknown }).status === 'string'
    ) {
      const s = (data as { status: string }).status;
      if (s === 'cloudflare' || s === 'direct') return s;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function refreshLinkRow(id: string): Promise<TrackingLink | null> {
  const { data } = await supabase
    .from('tracking_links')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  return data ?? null;
}
export type CfStatus = 'checking' | 'ok' | 'blocked' | 'unknown';

export async function runCloudflareCheck(url?: string): Promise<CfStatus> {
  // منطق الفحص الحالي أو إرجاع حالة افتراضية
  if (!url) return 'unknown';
  return 'unknown';
}
