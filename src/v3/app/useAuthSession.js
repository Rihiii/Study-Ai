import { useEffect, useState } from "react";
import { supabase as defaultSupabase } from "../../lib/supabase.js";

export function useAuthSession(client = defaultSupabase) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(client));

  useEffect(() => {
    if (!client) {
      setSession(null);
      setLoading(false);
      return undefined;
    }
    let active = true;
    client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error("Session restore failed:", error);
      setSession(data?.session ?? null);
      setLoading(false);
    }).catch((error) => {
      if (!active) return;
      console.error("Session restore failed:", error);
      setLoading(false);
    });
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
      data?.subscription?.unsubscribe();
    };
  }, [client]);

  return { session, user: session?.user ?? null, loading, configured: Boolean(client) };
}
