import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYNTHETIC_DOMAIN = 'dashboard.local';
const USERNAME_REGEX = /^[a-z0-9._-]{3,30}$/;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return json({ error: 'Missing Authorization header' }, 401);
    }

    // عميل للتحقق من هوية المتصل الحالي
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
      error: callerError,
    } = await userClient.auth.getUser();

    if (callerError || !caller) {
      return json({ error: 'Invalid session' }, 401);
    }

    // عميل بصلاحيات إدارية (السيرفر فقط)
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // تحديد أقدم مستخدم كـ Owner/Admin
    const { data: usersPage, error: listErr } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

    if (listErr) {
      return json({ error: listErr.message }, 500);
    }

    const sortedUsers = [...usersPage.users].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    const owner = sortedUsers[0];
    if (!owner || owner.id !== caller.id) {
      return json({ error: 'Not authorized' }, 403);
    }

    const payload = await req.json();
    const action = payload?.action as 'list' | 'create' | 'delete';

    if (action === 'list') {
      const users = sortedUsers.map((u) => ({
        id: u.id,
        username: (u.email ?? '').split('@')[0],
        created_at: u.created_at,
      }));
      return json({ users });
    }

    if (action === 'create') {
      const username = String(payload?.username ?? '').toLowerCase().trim();
      const password = String(payload?.password ?? '');

      if (!USERNAME_REGEX.test(username)) {
        return json({ error: 'Invalid username' }, 400);
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters' }, 400);
      }

      const email = `${username}@${SYNTHETIC_DOMAIN}`;

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (createErr) {
        return json({ error: createErr.message }, 400);
      }

      return json({ id: created.user.id, username }, 201);
    }

    if (action === 'delete') {
      const targetUserId = String(payload?.userId ?? '');

      if (!targetUserId) {
        return json({ error: 'Missing userId' }, 400);
      }
      if (targetUserId === caller.id || targetUserId === owner.id) {
        return json({ error: 'Cannot delete yourself or the owner' }, 400);
      }

      // نقل الروابط إلى الأدمن قبل حذف الحساب
      const { error: reassignErr } = await adminClient
        .from('tracking_links')
        .update({ user_id: caller.id })
        .eq('user_id', targetUserId);

      if (reassignErr) {
        return json({ error: reassignErr.message }, 500);
      }

      const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId);
      if (deleteErr) {
        return json({ error: deleteErr.message }, 500);
      }

      return json({ ok: true });
    }

    return json({ error: 'Unsupported action' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return json({ error: message }, 500);
  }
});
2. خطوات النشر والأسرار (Secrets)
اربط المشروع بـ Supabase CLI ثم ارفع الدالة:

Bash
supabase functions deploy admin-users
تأكد من ضبط SUPABASE_SERVICE_ROLE_KEY في أسرار المشروع (في Supabase Hosted تُحقن تلقائياً داخل Functions، لكن تحقق منها في Edge Functions → Secrets إذا كنت تستخدم بيئة مخصصة).

احذف أو عطّل دوال SQL القديمة (list_users, admin_create_user, admin_delete_user) إذا لم تعد بحاجة إليها حتى لا يبقى مسار قديم غير متزامن.

3. استدعاء الدالة من الواجهة (src/lib/adminUsers.ts)
TypeScript
import { supabase } from './supabaseClient'; // عدّل المسار حسب ملفك

export async function listAdminUsers() {
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'list' },
  });
  if (error) throw error;
  return data.users as Array<{ id: string; username: string; created_at: string }>;
}

export async function createAdminUser(username: string, password: string) {
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'create', username, password },
  });
  if (error) throw error;
  return data as { id: string; username: string };
}

export async function deleteAdminUser(userId: string) {
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'delete', userId },
  });
  if (error) throw error;
  return data as { ok: boolean };
}

supabase login
supabase link --project-ref lmufidmniriahqfrirlt
supabase functions deploy admin-users --no-verify-jwt
