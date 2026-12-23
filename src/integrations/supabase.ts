import "server-only";
import { createClient } from "@supabase/supabase-js";

export function supabase(role: "public" | "service") {
  const url = process.env.SUPABASE_URL;
  const key = role === "public" ? process.env.SUPABASE_ANON_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error(`Configuração do Supabase ausente para acesso ${role}.`);
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
