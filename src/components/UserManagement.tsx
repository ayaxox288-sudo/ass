import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Users,
  UserPlus,
  Trash2,
  Loader2,
  AlertCircle,
  Check,
  Crown,
  X,
} from 'lucide-react';

interface UserRow {
  id: string;
  username: string;
  created_at: string;
  isSelf?: boolean;
  isOwner?: boolean;
}

function ErrorBar({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
      <AlertCircle className="w-4 h-4 shrink-0" />
      {msg}
    </div>
  );
}

export default function UserManagement() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdOk, setCreatedOk] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getUser();
    const me = sessionData.user?.id;

    const { data: adminFlag } = await supabase.rpc('is_admin');
    setIsAdmin(Boolean(adminFlag));

    if (!adminFlag) {
      setUsers([]);
      setLoading(false);
      return;
    }

    const { data, error: err } = await supabase.rpc('list_users');
    if (err) {
      setError('تعذّر تحميل قائمة الحسابات.');
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as { id: string; username: string; created_at: string }[];
    const withFlags = rows.map((u, i) => ({
      ...u,
      isSelf: u.id === me,
      isOwner: i === 0,
    }));
    setUsers(withFlags);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreatedOk(null);

    if (newUsername.trim().length < 3) {
      setCreateError('اسم المستخدم 3 أحرف على الأقل.');
      return;
    }
    if (newPassword.length < 6) {
      setCreateError('كلمة المرور 6 أحرف على الأقل.');
      return;
    }

    setCreating(true);
    const { error: err } = await supabase.rpc('admin_create_user', {
      p_username: newUsername.trim(),
      p_password: newPassword,
    });
    setCreating(false);

    if (err) {
      const msg = err.message || '';
      setCreateError(
        msg.includes('Username taken')
          ? 'اسم المستخدم محجوز مسبقاً.'
          : msg.includes('Invalid username')
          ? 'اسم المستخدم غير صالح (حروف إنجليزية، أرقام، نقطة، شرطة فقط).'
          : 'تعذّر إنشاء الحساب. حاول مجدداً.'
      );
      return;
    }

    setCreatedOk(`تم إنشاء الحساب "${newUsername.trim()}" — شارك بياناته معه لتسجيل الدخول.`);
    setNewUsername('');
    setNewPassword('');
    setShowCreate(false);
    load();
  }

  async function handleDelete(u: UserRow) {
    if (!confirm(`حذف حساب "${u.username}"؟ سيتم نقل روابطه إلى حسابك.`)) return;
    setDeleting(u.id);
    const { error: err } = await supabase.rpc('admin_delete_user', {
      p_user_id: u.id,
    });
    setDeleting(null);
    if (err) {
      setError('تعذّر حذف الحساب.');
      return;
    }
    setError(null);
    load();
  }

  return (
    <div className="rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Users className="w-5 h-5 text-cyan-400" />
          إدارة الحسابات
        </h2>
        {isAdmin && (
          <button
            onClick={() => {
              setShowCreate((s) => !s);
              setCreateError(null);
              setCreatedOk(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors"
          >
            {showCreate ? <X className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
            {showCreate ? 'إلغاء' : 'حساب جديد'}
          </button>
        )}
      </div>

      {createdOk && (
        <div className="flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 mb-4">
          <Check className="w-4 h-4 shrink-0" />
          {createdOk}
        </div>
      )}

      {showCreate && isAdmin && (
        <form onSubmit={handleCreate} className="space-y-3 mb-6 rounded-xl bg-slate-950/60 border border-slate-800 p-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              اسم المستخدم
            </label>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="ahmad"
              dir="ltr"
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              كلمة المرور
            </label>
            <input
              type="text"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="6 أحرف على الأقل"
              dir="ltr"
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition"
            />
          </div>
          {createError && <ErrorBar msg={createError} />}
          <button
            type="submit"
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors"
          >
            {creating && <Loader2 className="w-4 h-4 animate-spin" />}
            إنشاء الحساب
          </button>
        </form>
      )}

      {error && <div className="mb-4"><ErrorBar msg={error} /></div>}

      {loading ? (
        <div className="py-8 text-center text-slate-400 text-sm">جارٍ التحميل...</div>
      ) : !isAdmin ? (
        <p className="py-4 text-sm text-slate-400 text-center">
          إدارة الحسابات متاحة لصاحب الحساب الأول (المالك) فقط.
        </p>
      ) : users.length === 0 ? (
        <p className="py-4 text-sm text-slate-400 text-center">لا توجد حسابات بعد.</p>
      ) : (
        <ul className="divide-y divide-slate-800 -mx-2">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-2 py-3">
              <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-cyan-400 font-bold text-sm shrink-0">
                {u.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-200" dir="ltr">
                    {u.username}
                  </span>
                  {u.isOwner && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] px-2 py-0.5">
                      <Crown className="w-3 h-3" />
                      المالك
                    </span>
                  )}
                  {u.isSelf && (
                    <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[10px] px-2 py-0.5">
                      أنت
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  أُنشئ في {new Date(u.created_at).toLocaleDateString('ar', { dateStyle: 'medium' })}
                </div>
              </div>
              {!u.isSelf && !u.isOwner && (
                <button
                  onClick={() => handleDelete(u)}
                  disabled={deleting === u.id}
                  title="حذف الحساب"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors disabled:opacity-40"
                >
                  {deleting === u.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
