import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';
import Home from '@/pages/Home';
import ShortLinkPage from '@/pages/ShortLink';
import Login from '@/pages/Login';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('l')) {
    return <ShortLinkPage />;
  }

  return <Dashboard />;
}

function Dashboard() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950" />;
  }

  if (!session) {
    return <Login onSignedIn={() => {}} />;
  }

  return (
    <>
      <Home onSignOut={signOut} />
    </>
  );
}
