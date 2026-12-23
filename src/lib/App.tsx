import { FormEvent, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  type AdminUser,
} from './lib/adminUsers';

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

  // حالة إدارة المستخدمين (للأدمن فقط)
  const [isAdmin, setIsAdmin] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, nextSession) => {
      setSession(nextSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function loadUsersIfAdmin(currentSession: Session) {
    setUsersLoading(true);
    setAdminError(null);
    try {
      const list = await listAdminUsers();
      setUsers(list);
      const ownerId = list[0]?.id;
      setIsAdmin(Boolean(ownerId && ownerId === currentSession.user.id));
    } catch {
      // في حال لم يكن المستخدم أدمن (403) أو لم تُنشر الدالة بعد
      setIsAdmin(false);
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  }

  useEffect(() => {
    if (session) {
      void loadUsersIfAdmin(session);
    } else {
      setIsAdmin(false);
      setUsers([]);
    }
  }, [session]);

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

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setAdminError(null);
    setAdminMsg(null);

    try {
      const created = await createAdminUser(newUsername, newPassword);
      setAdminMsg(`تم إنشاء الحساب: ${created.username}`);
      setNewUsername('');
      setNewPassword('');
      await loadUsersIfAdmin(session);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
    }
  }

  async function handleDeleteUser(userId: string) {
    if (!session) return;
    setAdminError(null);
    setAdminMsg(null);

    try {
      await deleteAdminUser(userId);
      setAdminMsg('تم حذف الحساب ونقل روابطه إلى الأدمن.');
      await loadUsersIfAdmin(session);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'تعذر حذف الحساب.');
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  if (session) {
    const ownerId = users[0]?.id;

    return (
      <main dir="rtl" className="min-h-screen bg-[#070d14] text-slate-100 p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold">لوحة تتبّع الرابط</h1>
              <p className="text-sm text-slate-300 mt-1">
                الحساب الحالي: <span className="font-mono">{session.user.email}</span>
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700"
            >
              خروج
            </button>
          </div>

          {isAdmin && (
            <section className="rounded-2xl border border-slate-800 bg-[#0d1622] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">إدارة المستخدمين</h2>
                <button
                  type="button"
                  onClick={() => void loadUsersIfAdmin(session)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
                >
                  تحديث القائمة
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="اسم المستخدم الجديد"
                  className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="كلمة المرور (6+ أحرف)"
                  className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-400 text-slate-950 font-bold py-2 text-sm hover:bg-cyan-300"
                >
                  إضافة مستخدم
                </button>
              </form>

              {adminError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
                  {adminError}
                </div>
              )}
              {adminMsg && (
                <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-3.5 py-2.5 text-sm text-cyan-200">
                  {adminMsg}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 px-3">اسم المستخدم</th>
                      <th className="py-2 px-3">الدور</th>
                      <th className="py-2 px-3">إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersLoading ? (
                      <tr>
                        <td colSpan={3} className="py-4 px-3 text-slate-400">
                          جاري التحميل...
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const locked = u.id === session.user.id || u.id === ownerId;
                        return (
                          <tr key={u.id} className="border-b border-slate-800/60">
                            <td className="py-2.5 px-3 font-mono">{u.username}</td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {u.id === ownerId ? 'مالك / أدمن' : 'عضو'}
                            </td>
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => void handleDeleteUser(u.id)}
                                className="rounded-lg bg-red-950/60 border border-red-500/40 px-3 py-1 text-xs text-red-200 hover:bg-red-900/60 disabled:opacity-40"
                              >
                                حذف
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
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
git status
git add src/components/LinkDetails.tsx
git commit -m "fix: remove stray git commands from LinkDetails"
git push
