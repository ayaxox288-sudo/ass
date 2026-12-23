import { useCallback, useEffect, useState } from 'react';
import { supabase, type TrackingLink, SITE_URL } from '@/lib/supabase';
import CreateLinkForm from '@/components/CreateLinkForm';
import LinksList from '@/components/LinksList';
import LinkDetails from '@/components/LinkDetails';
import UserManagement from '@/components/UserManagement';
import {
  Radar,
  ShieldCheck,
  Zap,
  Globe2,
  MousePointerClick,
  Link2,
  LogOut,
} from 'lucide-react';

interface VisitRow {
  link_id: string;
  created_at: string;
}

interface HomeProps {
  onSignOut: () => void;
}

export default function Home({ onSignOut }: HomeProps) {
  const [selected, setSelected] = useState<TrackingLink | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [visitRows, setVisitRows] = useState<VisitRow[]>([]);

  const loadVisits = useCallback(async () => {
    const { data } = await supabase
      .from('visits')
      .select('link_id, created_at')
      .order('created_at', { ascending: false })
      .limit(500);
    setVisitRows(data ?? []);
  }, []);

  useEffect(() => {
    loadVisits();
  }, [loadVisits, refreshKey]);

  function handleCreated() {
    setRefreshKey((k) => k + 1);
    setSelected(null);
  }

  const selectedVisits = visitRows.filter((v) => v.link_id === selected?.id);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Hero */}
      <header className="relative overflow-hidden border-b border-slate-800">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(600px 300px at 70% -10%, rgba(6,182,212,0.25), transparent), radial-gradient(400px 200px at 20% 0%, rgba(14,165,233,0.15), transparent)',
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-cyan-500 flex items-center justify-center">
                <Radar className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight">تتبّع الرابط</span>
                <span className="block text-[11px] text-slate-400 -mt-0.5">IP Logger</span>
              </div>
            </div>
            <button
              onClick={onSignOut}
              title="تسجيل الخروج"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-red-400 hover:border-red-500/40 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              خروج
            </button>
          </div>
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-20 text-center">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto">
            أنشئ روابط تتتبّع <span className="text-cyan-400">كل من زارها</span>
          </h1>
          <p className="mt-4 text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            ولّد رابطاً قصيراً، شاركه في أي مكان، وشاهد عنوان IP لكل زائر،
            موقعه، نوع جهازه، ووقت زيارته — في الوقت الفعلي.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-cyan-400" /> بياناتك محمية بكلمة مرور
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-cyan-400" /> نتائج فورية
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-cyan-400" /> مجاني تماماً
            </span>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 -mt-8 relative">
        <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
          {/* Left: create + list */}
          <div className="space-y-6">
            <section className="rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold mb-4">
                <MousePointerClick className="w-5 h-5 text-cyan-400" />
                رابط جديد
              </h2>
              <CreateLinkForm onCreated={handleCreated} />
            </section>

            <section className="rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur overflow-hidden">
              <h2 className="flex items-center gap-2 px-6 pt-5 pb-3 text-sm font-semibold text-slate-300">
                <Link2 className="w-4 h-4 text-cyan-400" />
                روابطي
              </h2>
              <LinksList
                onSelect={setSelected}
                refreshKey={refreshKey}
                selectedId={selected?.id ?? null}
              />
            </section>

            <UserManagement />
          </div>

          {/* Right: details */}
          <section className="rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur p-6 min-h-[400px]">
            {selected ? (
              <LinkDetails
                link={selected}
                visitCount={selectedVisits.length}
                latestVisitAt={selectedVisits[0]?.created_at ?? null}
                onRefresh={() => setRefreshKey((k) => k + 1)}
              />
            ) : (
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-6">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center mb-4">
                  <Radar className="w-7 h-7 text-cyan-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-200">
                  اختر رابطاً لعرض إحصائياته
                </h3>
                <p className="mt-2 text-sm text-slate-400 max-w-sm leading-relaxed">
                  أنشئ رابط تتبّع من اليمين، أو اختر رابطاً من القائمة لعرض
                  سجل الزيارات المباشر: عناوين IP، المواقع، الأجهزة، والأوقات.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* How it works */}
        <section className="mt-16 grid sm:grid-cols-3 gap-4">
          {[
            {
              n: '1',
              t: 'أنشئ الرابط',
              d: 'ضع رابط الوجهة الذي سيذهب إليه الزائر بعد تسجيل زيارته.',
            },
            {
              n: '2',
              t: 'شاركه',
              d: 'انسخ رابط التتبّع وشاركه في الرسائل أو وسائل التواصل.',
            },
            {
              n: '3',
              t: 'راقب الزيارات',
              d: 'كل زائر يظهر في السجل فوراً مع IP وموقعه وجهازه ووقته.',
            },
          ].map((s) => (
            <div
              key={s.n}
              className="rounded-2xl bg-slate-900/70 border border-slate-800 p-6"
            >
              <div className="w-9 h-9 rounded-full bg-cyan-500/15 text-cyan-400 font-bold flex items-center justify-center mb-3">
                {s.n}
              </div>
              <h3 className="font-semibold text-slate-100">{s.t}</h3>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{s.d}</p>
            </div>
          ))}
        </section>

        <footer className="mt-16 py-8 border-t border-slate-800 text-center text-xs text-slate-500 leading-relaxed">
          <p dir="ltr" className="mb-1">
            {SITE_URL.replace(/^https?:\/\//, '')}
          </p>
          استخدم هذه الأداة بمسؤولية وضمن ما تسمح به القوانين المحلية.
          تتبّع الأشخاص دون علمهم أو موافقتهم قد يكون مخالفاً للقانون.
        </footer>
      </main>
    </div>
  );
}
