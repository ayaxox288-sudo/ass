import type { Visit } from '@/lib/supabase';
import { reportFields } from '@/lib/report';

export function printVisitReport(visit: Visit, linkTitle: string) {
  const win = window.open('', '_blank', 'width=800,height=900');
  if (!win) return;
  const rows = reportFields(visit)
    .map(
      (f) =>
        `<tr><th>${f.label}</th><td dir="auto">${f.value}</td></tr>`
    )
    .join('');
  win.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>تقرير الزيارة — ${linkTitle}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 0; padding: 40px; color: #0f172a; }
  header { border-bottom: 3px solid #06b6d4; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { margin: 0; font-size: 22px; }
  .sub { color: #64748b; font-size: 13px; margin-top: 4px; }
  .badge { font-size: 12px; font-weight: bold; color: #0e7490; background: #ecfeff; border: 1px solid #a5f3fc; border-radius: 999px; padding: 4px 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #e2e8f0; padding: 10px 14px; text-align: right; font-size: 14px; }
  th { background: #f1f5f9; width: 200px; color: #334155; }
  td { word-break: break-word; }
  .warning { margin-top: 24px; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <header>
    <div>
      <h1>تقرير الزيارة</h1>
      <div class="sub">الرابط: ${linkTitle}</div>
    </div>
    <span class="badge">تتبّع الرابط</span>
  </header>
  <table>${rows}</table>
  <div class="warning">هذا التقرير مُولَّد آلياً من أداة تتبّع الرابط. استخدم البيانات بمسؤولية وضمن ما تسمح به القوانين المحلية.</div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 300); };</script>
</body>
</html>`);
  win.document.close();
}
