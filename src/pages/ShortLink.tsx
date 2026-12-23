import { useEffect, useState } from 'react';
import { supabase, TRACKER_FUNCTION_URL } from '@/lib/supabase';
import { Radar, Loader2 } from 'lucide-react';

// Collected synchronously so logging never delays the redirect.
function collectSyncHints(): Record<string, string | null> {
  const ua = navigator.userAgent;
  let model: string | null = null;
  const android = ua.match(/Android[^;)]*;\s*([^;)]+?)\s*(?:Build\/|\))/i);
  if (android) model = android[1];
  else if (/iphone/i.test(ua)) model = 'iPhone';
  else if (/ipad/i.test(ua)) model = 'iPad';

  return {
    device_model: model,
    screen: window.screen ? `${window.screen.width}x${window.screen.height}` : null,
    language: navigator.language || null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
  };
}

// More precise model via client hints; raced against a short timeout so an
// unresponsive browser API can never hold the redirect hostage.
async function preciseModel(): Promise<string | null> {
  try {
    const nav = navigator as Navigator & {
      userAgentData?: {
        getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }>;
      };
    };
    if (!nav.userAgentData?.getHighEntropyValues) return null;
    const hints = await nav.userAgentData.getHighEntropyValues(['model']);
    return hints.model || null;
  } catch {
    return null;
  }
}

export default function ShortLinkPage() {
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('l')?.trim() || '';

    if (!slug) {
      setError('الرابط غير صالح.');
      return;
    }

    const hints = collectSyncHints();
    const payload = Promise.race([
      preciseModel()
        .then((m) => JSON.stringify({ slug, ...hints, device_model: m ?? hints.device_model }))
        .catch(() => JSON.stringify({ slug, ...hints })),
      new Promise<string>((resolve) =>
        setTimeout(() => resolve(JSON.stringify({ slug, ...hints })), 250)
      ),
    ]);

    // Fire-and-forget with keepalive: the log request survives the page
    // navigating away, so the visitor is redirected without waiting for it.
    payload
      .then((body) =>
        fetch(TRACKER_FUNCTION_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {})
      )
      .catch(() => {});

    (async () => {
      // get_destination is the single anon-reachable way to resolve a slug;
      // the table itself is now locked behind login.
      const { data: dest, error: destErr } = await supabase.rpc(
        'get_destination',
        { p_slug: slug }
      );
      if (cancelled) return;
      if (destErr || !dest) {
        setError('هذا الرابط غير موجود أو تم حذفه.');
        return;
      }
      setRedirecting(true);
      window.location.replace(dest as string);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="text-center">
          <Radar className="w-10 h-10 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-300 font-medium">{error}</p>
          <a
            href="/"
            className="mt-4 inline-block text-sm text-cyan-400 hover:text-cyan-300"
          >
            العودة للرئيسية
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      {redirecting && (
        <Loader2 className="w-6 h-6 text-cyan-500 animate-spin" />
      )}
    </div>
  );
}
