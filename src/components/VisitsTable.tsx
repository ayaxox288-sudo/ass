import { useEffect, useRef, useState } from 'react';
import { supabase, type Visit, DEVICE_LABELS, destinationHost } from '@/lib/supabase';
import { printVisitReport } from '@/lib/printReport';
import {
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  Bot,
  ShieldAlert,
  Printer,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';

interface Props {
  linkId: string;
  linkTitle: string;
  refreshKey: number;
}

const DEVICE_ICONS: Record<string, typeof Monitor> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
};

export default function VisitsTable({ linkId, linkTitle, refreshKey }: Props) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const removeChannel = (ch: ReturnType<typeof supabase.channel> | null) => {
    if (ch) supabase.removeChannel(ch);
  };

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const { data, error: err } = await supabase
        .from('visits')
        .select('*')
        .eq('link_id', linkId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (cancelled) return;
      if (err) {
        setError('تعذّر تحميل الزيارات. حاول مجدداً.');
        setLoading(false);
        return;
      }
      setVisits(data ?? []);
      setLoading(false);
    }

    load();

    removeChannel(channelRef.current);
    const channel = supabase
      .channel(`visits-${linkId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'visits',
          filter: `link_id=eq.${linkId}`,
        },
        (payload) => {
          const fresh = payload.new as Visit;
          setVisits((prev) => [fresh, ...prev]);
        }
      )
      .subscribe();
    channelRef.current = channel;

    return () => {
      cancelled = true;
      removeChannel(channelRef.current);
      channelRef.current = null;
    };
  }, [linkId, refreshKey]);

  if (loading) {
    return (
      <div className="py-10 text-center text-slate-400 text-sm">
        جارٍ تحميل الزيارات...
      </div>
    );
  }

  if (error) {
    return <div className="py-10 text-center text-red-400 text-sm">{error}</div>;
  }

  if (visits.length === 0) {
    return (
      <div className="py-10 text-center">
        <Globe className="w-8 h-8 text-slate-600 mx-auto mb-3" />
        <p className="text-slate-400 text-sm">
          لا توجد زيارات بعد. شارك الرابط وستظهر الزيارات هنا فور وصول أول زائر.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-right">
        <thead>
          <tr className="text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
            <th className="px-4 py-3 font-medium">عنوان IP</th>
            <th className="px-4 py-3 font-medium">الموقع</th>
            <th className="px-4 py-3 font-medium">الجهاز</th>
            <th className="px-4 py-3 font-medium">الوجهة</th>
            <th className="px-4 py-3 font-medium">الحالة</th>
            <th className="px-4 py-3 font-medium">الوقت</th>
            <th className="px-4 py-3 font-medium text-left">إجراءات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {visits.map((v) => {
            const deviceKey = v.device_type ?? 'desktop';
            const DeviceIcon = DEVICE_ICONS[deviceKey] ?? Monitor;
            const deviceLabel = DEVICE_LABELS[deviceKey] ?? 'غير معروف';
            const time = new Date(v.created_at);
            const isExpanded = expanded === v.id;
            return (
              <>
                <tr
                  key={v.id}
                  className={`hover:bg-slate-800/40 transition-colors cursor-pointer ${isExpanded ? 'bg-slate-800/60' : ''}`}
                  onClick={() => setExpanded(isExpanded ? null : v.id)}
                >
                  <td className="px-4 py-3 font-mono text-cyan-300" dir="ltr">
                    {v.ip || 'غير معروف'}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    {[v.city, v.country].filter(Boolean).join('، ') || 'غير معروف'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <DeviceIcon className="w-4 h-4 text-cyan-400" />
                      {v.device_model || deviceLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300" dir="ltr">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-400" />
                      {destinationHost(v.destination)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {v.is_vpn && (
                      <span
                        title="يستخدم VPN أو بروكسي"
                        className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] px-2 py-0.5"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        VPN
                      </span>
                    )}
                    {v.is_bot && (
                      <span
                        title="روبوت أو زاحف آلي"
                        className="inline-flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-[11px] px-2 py-0.5"
                      >
                        <Bot className="w-3 h-3" />
                        روبوت
                      </span>
                    )}
                    {!v.is_vpn && !v.is_bot && (
                      <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] px-2 py-0.5">
                        زائر عادي
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {time.toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded(isExpanded ? null : v.id);
                      }}
                      title="تفاصيل أكثر"
                      className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        printVisitReport(v, linkTitle);
                      }}
                      title="طباعة تقرير الزيارة"
                      className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    {v.destination && (
                      <a
                        href={v.destination}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={`الوجهة: ${v.destination}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </td>
              </tr>
              {isExpanded && (
                <tr key={`${v.id}-details`} className="bg-slate-900/80">
                  <td colSpan={7} className="px-4 py-4">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3">
                        <div className="text-slate-500 mb-1">موديل الجهاز</div>
                        <div className="text-slate-200 font-medium" dir="auto">{v.device_model || 'غير معروف'}</div>
                      </div>
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3">
                        <div className="text-slate-500 mb-1">دقة الشاشة</div>
                        <div className="text-slate-200 font-medium" dir="ltr">{v.screen || 'غير معروف'}</div>
                      </div>
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3">
                        <div className="text-slate-500 mb-1">لغة المتصفح</div>
                        <div className="text-slate-200 font-medium" dir="ltr">{v.language || 'غير معروف'}</div>
                      </div>
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3">
                        <div className="text-slate-500 mb-1">المنطقة الزمنية</div>
                        <div className="text-slate-200 font-medium" dir="ltr">{v.timezone || 'غير معروف'}</div>
                      </div>
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3 sm:col-span-2">
                        <div className="text-slate-500 mb-1">مزوّد خدمة الإنترنت</div>
                        <div className="text-slate-200 font-medium" dir="auto">{v.isp || 'غير معروف'}</div>
                      </div>
                      <div className="rounded-lg bg-slate-800/60 border border-slate-700/50 p-3 sm:col-span-2">
                        <div className="text-slate-500 mb-1">الوجهة الكاملة</div>
                        <div className="text-slate-200 font-medium break-all" dir="ltr">{v.destination || 'غير معروف'}</div>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </>
            );
          })}
        </tbody>
      </table>
      <div className="px-4 pt-3 text-xs text-slate-500">آخر 100 زيارة</div>
    </div>
  );
}
