import { createClient } from "@supabase/supabase-js";
import { getAffiliateConfig } from "./config";

// Service-Role-Client für das SEPARATE Affiliate-Supabase-Projekt.
// Ausschließlich serverseitig verwenden; der Key darf nie in Client-Code,
// Logs oder Antworten erscheinen. Dies ist bewusst NICHT der
// Poise-Connect-Client aus app/api/_lib/server.js.
export function affiliateAdmin(env = process.env) {
  const config = getAffiliateConfig(env);
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
    throw new Error("AFFILIATE_SUPABASE_CONFIG_MISSING");
  }
  return createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { persistSession: false },
  });
}
