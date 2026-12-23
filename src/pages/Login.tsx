import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Radar, Loader2, AlertCircle, Lock, User } from 'lucide-react';

interface Props {
  onSignedIn: () => void;
}

// Social sign-in links carry a synthetic email built from the username so we
// can use the built-in email/password auth without custom tables.
export function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${clean || 'user'}@dashboard.local`;
}

export function extractUsername(email: string): string {
  return email.replace(/@dashboard\.local$/i, '');
}

export default function Login({ onSignedIn }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasUsers, setHasUsers] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.rpc('has_users').then(({ data }) => {
      setHasUsers(data === null ? null : Boolean(data));
      if (data === false) setMode('signup');
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 3) {
      setError('اسم المستخدم يجب أن يكون 3 أحرف على الأقل (حروف إنجليزية وأرقام).');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    const email = usernameToEmail(username);
    setLoading(true);

    if (mode === 'signup') {
      const { error: err } = await supabase.auth.signUp({ email, password });
      if (err) {
        setLoading(false);
        setError(
          err.message.includes('already')
            ? 'اسم المستخدم محجوز مسبقاً.'
            : 'تعذّر إنشاء الحساب. حاول مجدداً.'
        );
        return;
      }
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) {
        setLoading(false);
        setError('بيانات الدخول غير صحيحة.');
        return;
      }
    }

    setLoading(false);
    onSignedIn();
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500 flex items-center justify-center mx-auto mb-4">
            <Radar className="w-8 h-8 text-slate-950" />
          </div>
          <h1 className="text-2xl font-bold text-slate-100">لوحة تتبّع الرابط</h1>
          <p className="mt-2 text-sm text-slate-400">
            {mode === 'signup'
              ? 'أنشئ حساب المالك (لأول مرة فقط).'
              : 'سجّل دخولك للوصول إلى بيانات الروابط.'}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="relative -left-[9px] -top-1 rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur p-6 space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              اسم المستخدم
            </label>
            <div className="relative">
              <User className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                dir="ltr"
                autoComplete="username"
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pr-10 pl-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pr-10 pl-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
              />
            </div>
          </div>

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
            {mode === 'signup' ? 'إنشاء حساب' : 'دخول'}
          </button>

          <p className="text-center text-xs text-slate-500">
            {mode === 'signin' ? (
              <>
                ليس لديك حساب؟{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="text-cyan-400 hover:text-cyan-300"
                >
                  إنشاء حساب
                </button>
              </>
            ) : (
              <>
                لديك حساب؟{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className="text-cyan-400 hover:text-cyan-300"
                >
                  تسجيل الدخول
                </button>
              </>
            )}
          </p>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          البيانات محمية — لا يمكن الوصول إليها دون تسجيل الدخول.
        </p>
      </div>
    </div>
  );
}
