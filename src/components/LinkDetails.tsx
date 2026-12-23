import { useState } from 'react';
import { supabase, buildTrackingUrl, type TrackingLink } from '@/lib/supabase';
import { runCloudflareCheck, type CfStatus } from '@/lib/cloudflareCheck';
import VisitsTable from './VisitsTable';
import { Copy, Check, MapPin, Users, Clock, RefreshCw, Cloud, ShieldCheck, HelpCircle, Loader2 } from 'lucide-react';

interface Props {
  link: TrackingLink;
  visitCount: number;
  latestVisitAt: string | null;
  onRefresh: () => void;
}

export default function LinkDetails({ link, visitCount, latestVisitAt, onRefresh }: Props) {
  const [copied, setCopied] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [cf, setCf] = useState<CfStatus | null>(
    link.checked_at === null || link.checked_at === undefined
      ? null
      : link.is_cloudflare
      ? 'cloudflare'
      : 'direct'
  );
  const [checking, setChecking] = useState(false);
  const trackingUrl = buildTrackingUrl(link.slug);

  async function checkCf() {
    setChecking(true);
    const status = await runCloudflareCheck(link.slug);
    setCf(status);
    setChecking(false);
    const fresh = await supabase
      .from('tracking_links')
      .select('is_cloudflare, checked_at')
      .eq('id', link.id)
      .maybeSingle();
    if (fresh.data) {
      setCf(fresh.data.is_cloudflare ? 'cloudflare' : 'direct');
    }
    onRefresh();
  }

  function copy() {
    navigator.clipboard.writeText(trackingUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="text-lg font-semibold text-slate-100 truncate">{link.title}</h3>
          <button
            onClick={onRefresh}
            title="تحديث"
            className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-700 p-2 pr-4" dir="ltr">
          <span className="flex-1 text-sm text-cyan-300 font-mono truncate">{trackingUrl}</span>
          <button
            onClick={copy}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'تم النسخ' : 'نسخ'}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500" dir="ltr">
          {link.redirect_url}
        </p>
        <button
          onClick={checkCf}
          disabled={checking}
          className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300 transition-colors"
        >
          {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          فحص حالة Cloudflare
        </button>
        {cf && (
          <span
            className={`inline-flex items-center gap-1 rounded-full border text-[11px] px-2.5 py-0.5 mr-2 ${
              cf === 'cloudflare'
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                : cf === 'direct'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {cf === 'cloudflare' ? (
              <>
                <Cloud className="w-3 h-3" /> خلف Cloudflare
              </>
            ) : cf === 'direct' ? (
              <>
                <ShieldCheck className="w-3 h-3" /> بدون Cloudflare
              </>
            ) : (
              <>
                <HelpCircle className="w-3 h-3" /> فحص غير حاسم
              </>
            )}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Users className="w-3.5 h-3.5 text-cyan-400" />
            إجمالي الزيارات
          </div>
          <div className="text-2xl font-bold text-slate-100">{visitCount}</div>
        </div>
        <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            آخر زيارة
          </div>
          <div className="text-sm font-semibold text-slate-100 pt-1">
            {latestVisitAt
              ? new Date(latestVisitAt).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' })
              : '—'}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800 text-sm font-medium text-slate-300">
          <MapPin className="w-4 h-4 text-cyan-400" />
          سجل الزيارات
        </div>
        <VisitsTable linkId={link.id} linkTitle={link.title} refreshKey={refreshKey} />
      </div>

      <button
        onClick={() => setRefreshKey((k) => k + 1)}
        className="w-full rounded-xl border border-slate-700 hover:border-cyan-500/50 hover:text-cyan-300 px-4 py-2.5 text-sm text-slate-300 transition-colors"
      >
        تحديث السجل
      </button>
    </div>
  );
}
