import { createServerFn } from "@tanstack/react-start";

export type PublicConfig = { supabaseUrl: string; supabasePublishableKey: string } | null;

/** Browser-safe connection details for the Supabase project. Returns null until both are set. */
export const getPublicConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicConfig> => {
    const supabaseUrl = process.env["CHAT_SUPABASE_URL"]?.trim();
    const supabasePublishableKey = process.env["CHAT_SUPABASE_PUBLISHABLE_KEY"]?.trim();
    if (!supabaseUrl || !supabasePublishableKey) return null;
    return { supabaseUrl, supabasePublishableKey };
  },
);
