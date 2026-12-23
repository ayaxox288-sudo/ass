import { supabase } from './supabase';

export type AdminUser = {
  id: string;
  username: string;
  created_at: string;
};

export async function listAdminUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'list' },
  });
  if (error) throw error;
  return (data?.users ?? []) as AdminUser[];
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
