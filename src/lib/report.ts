import type { Visit } from '@/lib/supabase';
import { DEVICE_LABELS } from '@/lib/supabase';

function field(label: string, value: string) {
  return { label, value };
}

export function reportFields(visit: Visit): { label: string; value: string }[] {
  const device = DEVICE_LABELS[visit.device_type ?? ''] ?? 'غير معروف';
  const ua = visit.user_agent || 'غير معروف';
  return [
    field('عنوان IP', visit.ip || 'غير معروف'),
    field('الوقت', new Date(visit.created_at).toLocaleString('ar', { dateStyle: 'full', timeStyle: 'medium' })),
    field('الدولة', visit.country || 'غير معروف'),
    field('المدينة', visit.city || 'غير معروف'),
    field('نوع الجهاز', device),
    field('موديل الجهاز', visit.device_model || 'غير معروف'),
    field('دقة الشاشة', visit.screen || 'غير معروف'),
    field('لغة المتصفح', visit.language || 'غير معروف'),
    field('المنطقة الزمنية', visit.timezone || 'غير معروف'),
    field('مزوّد الخدمة', visit.isp || 'غير معروف'),
    field('يستخدم VPN / بروكسي', visit.is_vpn ? 'نعم' : 'لا'),
    field('روبوت / زاحف', visit.is_bot ? 'نعم' : 'لا'),
    field('المصدر', visit.referer || 'مباشر'),
    field('الوجهة', visit.destination || 'غير معروف'),
    field('المتصفح (User Agent)', ua),
  ];
}
