import { useState } from 'react';
import { supabase, buildTrackingUrl } from '@/lib/supabase';
import { runCloudflareCheck, type CfStatus } from '@/lib/cloudflareCheck';
import { Loader2, AlertCircle, Cloud, ShieldCheck, HelpCircle } from 'lucide-react';

interface Props {
  onCreated: () => void;
}

function randomSlug(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  const arr = new Uint8Array(10);
  crypto.getRandomValues(arr);
  for (const b of arr) s += chars[b % chars.length];
  return s;
}

export default function CreateLinkForm({ onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cfStatus, setCfStatus] = useState<CfStatus | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCfStatus(null);

    let normalized = url.trim();
    if (!normalized) {
      setError('أدخل رابط الوجهة.');
      return;
    }
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = 'https://' + normalized;
    }
    try {
      const parsed = new URL(normalized);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error('bad protocol');
      normalized = parsed.toString();
    } catch {
      setError('الرابط غير صالح. مثال: example.com/page');
      return;
    }

    setLoading(true);
    const slug = randomSlug();
    const { error: err } = await supabase.from('tracking_links').insert({
      slug,
      title: title.trim() || normalized.replace(/^https?:\/\//, '').slice(0, 60),
      redirect_url: normalized,
    });
    if (err) {
      setLoading(false);
      setError('تعذّر إنشاء الرابط. حاول مجدداً.');
      return;
    }
    const cf = await runCloudflareCheck(slug);
    setLoading(false);
    setCfStatus(cf);
    setTitle('');
    setUrl('');
    onCreated();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">
          رابط الوجهة <span className="text-cyan-400">*</span>
        </label>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="example.com/page"
          dir="ltr"
          className="w-full rounded-xl bg-slate-900/80 border border-slate-700 px-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
        />
        <p className="mt-1.5 text-xs text-slate-500">
          الزائر يُسجّل أولاً ثم يُنقل تلقائياً إلى هذا الرابط.
        </p>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">
          اسم الرابط <span className="text-slate-500">(اختياري)</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: رابط الحملة"
          className="w-full rounded-xl bg-slate-900/80 border border-slate-700 px-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
        />
      </div>

      <div className="rounded-xl bg-slate-900/60 border border-slate-800 px-4 py-3 text-xs text-slate-400" dir="ltr">
        {buildTrackingUrl('your-unique-id').replace('your-unique-id', '••••••••••')}
      </div>

      {cfStatus && (
        <div
          className={`flex items-center gap-2 text-sm rounded-xl px-4 py-3 border ${
            cfStatus === 'cloudflare'
              ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
              : cfStatus === 'direct'
              ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
              : 'text-slate-400 bg-slate-800/60 border-slate-700'
          }`}
        >
          {cfStatus === 'cloudflare' ? (
            <Cloud className="w-4 h-4 shrink-0" />
          ) : cfStatus === 'direct' ? (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          ) : (
            <HelpCircle className="w-4 h-4 shrink-0" />
          )}
          {cfStatus === 'cloudflare'
            ? 'الوجهة محمية بخدمة Cloudflare.'
            : cfStatus === 'direct'
            ? 'الوجهة ليست خلف Cloudflare.'
            : 'لم نتمكن من فحص الوجهة (قد يكون الموقع غير متاح).'}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 px-5 py-3 font-semibold text-slate-950 transition-colors"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        إنشاء رابط التتبّع
      </button>
    </form>
  );
}
