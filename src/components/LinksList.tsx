import { useEffect, useState } from 'react';
import { supabase, buildTrackingUrl, type TrackingLink } from '@/lib/supabase';
import { Link2, Trash2, Copy, Check, ExternalLink } from 'lucide-react';

interface Props {
  onSelect: (link: TrackingLink) => void;
  refreshKey: number;
  selectedId: string | null;
}

export default function LinksList({ onSelect, refreshKey, selectedId }: Props) {
  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from('tracking_links')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error) setLinks(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [refreshKey]);

  async function remove(id: string) {
    await supabase.from('tracking_links').delete().eq('id', id);
    setLinks((prev) => prev.filter((l) => l.id !== id));
  }

  function copy(link: TrackingLink) {
    const url = buildTrackingUrl(link.slug);
    navigator.clipboard.writeText(url).then(() => {
      setCopied(link.id);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  if (loading) {
    return <div className="py-8 text-center text-slate-400 text-sm">جارٍ التحميل...</div>;
  }

  if (links.length === 0) {
    return (
      <div className="py-8 text-center">
        <Link2 className="w-8 h-8 text-slate-600 mx-auto mb-3" />
        <p className="text-slate-400 text-sm">لم تنشئ أي رابط بعد.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-800">
      {links.map((link) => (
        <li
          key={link.id}
          className={`flex items-center gap-3 px-4 py-3 transition-colors ${
            selectedId === link.id ? 'bg-cyan-500/10' : 'hover:bg-slate-800/40'
          }`}
        >
          <button
            onClick={() => onSelect(link)}
            className="flex-1 min-w-0 text-right"
          >
            <div className="font-medium text-slate-200 truncate">{link.title}</div>
            <div className="text-xs text-cyan-400 font-mono truncate" dir="ltr">
              {buildTrackingUrl(link.slug)}
            </div>
          </button>
          <button
            onClick={() => copy(link)}
            title="نسخ الرابط"
            className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
          >
            {copied === link.id ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
          <a
            href={link.redirect_url}
            target="_blank"
            rel="noopener noreferrer"
            title="فتح الوجهة"
            className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            onClick={() => remove(link.id)}
            title="حذف"
            className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
