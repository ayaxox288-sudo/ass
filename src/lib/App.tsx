import { FormEvent, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';

const SYNTHETIC_DOMAIN = 'dashboard.local';

function toSyntheticEmail(username: string) {
  const clean = username.trim().toLowerCase();
  return clean.includes('@') ? clean : `${clean}@${SYNTHETIC_DOMAIN}`;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, nextSession) => {
      setSession(nextSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || password.length < 6) {
      setErrorMsg('أدخل اسم مستخدم وكلمة مرور لا تقل عن 6 أحرف.');
      return;
    }

    setLoading(true);
    try {
      const email = toSyntheticEmail(cleanUser);

      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setErrorMsg(
            error.message.toLowerCase().includes('invalid')
              ? 'بيانات الدخول غير صحيحة أو الحساب غير موجود.'
              : error.message
          );
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setErrorMsg(error.message);
        } else if (!data.session) {
          setInfoMsg('تم إنشاء الحساب. راجع تأكيد البريد في Supabase أو سجّل الدخول.');
          setMode('login');
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  if (session) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#070d14] text-slate-100 p-6">
        <div className="max-w-3xl mx-auto rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">لوحة تتبّع الرابط</h1>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700"
            >
              خروج
            </button>
          </div>
          <p className="text-sm text-slate-300">
            تم تسجيل الدخول بنجاح: <span className="font-mono">{session.user.email}</span>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#070d14] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0d1622] p-6 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold">لوحة تتبّع الرابط</h1>
          <p className="text-sm text-slate-400">
            {mode === 'login' ? 'سجّل دخولك للوصول إلى بيانات الروابط.' : 'إنشاء حساب جديد'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm mb-1 text-slate-300">اسم المستخدم</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-400"
              placeholder="abokvp"
              autoComplete="username"
            />
          </div>

          <div>
            <label className="block text-sm mb-1 text-slate-300">كلمة المرور</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-400"
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-3.5 py-2.5 text-sm text-cyan-200">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-cyan-400 text-slate-950 font-bold py-2.5 hover:bg-cyan-300 disabled:opacity-50"
          >
            {loading ? 'جاري التنفيذ...' : mode === 'login' ? 'دخول' : 'إنشاء حساب'}
          </button>
        </form>

        <div className="text-center text-sm text-slate-400">
          {mode === 'login' ? (
            <>
              ليس لديك حساب؟{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setMode('signup');
                }}
                className="text-cyan-400 hover:underline"
              >
                إنشاء حساب
              </button>
            </>
          ) : (
            <>
              لديك حساب بالفعل؟{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setMode('login');
                }}
                className="text-cyan-400 hover:underline"
              >
                تسجيل الدخول
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
