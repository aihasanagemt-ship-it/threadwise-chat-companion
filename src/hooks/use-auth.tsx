import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { PublicConfig } from "@/lib/config.functions";

export type AuthState =
  | { status: "unconfigured" }
  | { status: "loading" }
  | { status: "signed-out"; supabase: SupabaseClient }
  | { status: "signed-in"; supabase: SupabaseClient; session: Session };

const AuthContext = createContext<AuthState>({ status: "loading" });

let cached: { url: string; client: SupabaseClient } | null = null;

// Browser only: the client keeps the session in the browser's storage.
function getBrowserClient(config: NonNullable<PublicConfig>) {
  if (!cached || cached.url !== config.supabaseUrl) {
    cached = {
      url: config.supabaseUrl,
      client: createClient(config.supabaseUrl, config.supabasePublishableKey),
    };
  }
  return cached.client;
}

export function AuthProvider({ config, children }: { config: PublicConfig; children: ReactNode }) {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const url = config?.supabaseUrl;
  const key = config?.supabasePublishableKey;

  useEffect(() => {
    if (!url || !key) return;
    const supabase = getBrowserClient({ supabaseUrl: url, supabasePublishableKey: key });
    setClient(supabase);
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    void supabase.auth.getSession().then(({ data: current }) => setSession(current.session));
    return () => data.subscription.unsubscribe();
  }, [url, key]);

  const value = useMemo<AuthState>(() => {
    if (!url || !key) return { status: "unconfigured" };
    if (!client || session === undefined) return { status: "loading" };
    if (!session) return { status: "signed-out", supabase: client };
    return { status: "signed-in", supabase: client, session };
  }, [url, key, client, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
