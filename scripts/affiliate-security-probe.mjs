#!/usr/bin/env node
// Berechtigungs-Proben für das SEPARATE Affiliate-Supabase-Projekt.
// Prüft mit Null-Effekt-Statements (Filter auf nicht existierende Schlüssel,
// es kann niemals eine Zeile betroffen sein), ob service_role unbeabsichtigte
// DELETE-/UPDATE-Rechte besitzt. Gibt niemals Schlüsselwerte aus.
//
// Erwartung NACH der Härtungsmigration
// 20261203000000_affiliate_security_hardening.sql:
//   * DELETE auf allen Tabellen BLOCKIERT (42501)
//   * UPDATE auf affiliate_audit_log, click_events,
//     partner_commission_rate_periods BLOCKIERT (42501)
//   * UPDATE auf commission_entries erlaubt (Statuswechsel), finanzielle
//     Felder sind dort per Trigger geschützt.
//
// Aufruf: node scripts/affiliate-security-probe.mjs

import { createClient } from "@supabase/supabase-js";

const url = process.env.AFFILIATE_SUPABASE_URL;
const key = process.env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "AFFILIATE_SUPABASE_URL / AFFILIATE_SUPABASE_SERVICE_ROLE_KEY fehlen."
  );
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

const TABLES = [
  "affiliate_partners",
  "partner_commission_rate_periods",
  "referral_customers",
  "referral_links",
  "click_events",
  "shopify_webhook_events",
  "shopify_orders",
  "order_attributions",
  "payouts",
  "commission_entries",
  "reward_discount_codes",
  "program_settings",
  "affiliate_audit_log",
];

// Tabellen, auf denen UPDATE nach der Härtung blockiert sein muss.
const IMMUTABLE_TABLES = new Set([
  "affiliate_audit_log",
  "click_events",
  "partner_commission_rate_periods",
]);

const UPDATE_PROBES = {
  affiliate_audit_log: { action: "__probe__" },
  click_events: { referrer_category: "other" },
  partner_commission_rate_periods: { valid_from: "2020-01-01" },
  commission_entries: { status: "pending" },
};

let failed = false;
function report(name, ok, detail) {
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} – ${detail}`);
}

console.log("Affiliate-Berechtigungs-Proben (Null-Effekt)");
console.log("============================================");

console.log("\nDELETE (erwartet: überall blockiert):");
for (const table of TABLES) {
  const query = supabase.from(table).delete();
  const { error } =
    table === "program_settings"
      ? await query.eq("key", "__nonexistent_probe__")
      : await query.eq("id", NIL_UUID);
  const blocked = Boolean(error) && error.code === "42501";
  report(
    `delete ${table}`,
    blocked,
    error ? `blockiert (${error.code})` : "ERLAUBT – Härtung fehlt"
  );
}

console.log("\nUPDATE (erwartet: unveränderliche Tabellen blockiert):");
for (const [table, patch] of Object.entries(UPDATE_PROBES)) {
  const { error } = await supabase.from(table).update(patch).eq("id", NIL_UUID);
  const blocked = Boolean(error) && error.code === "42501";
  const expectBlocked = IMMUTABLE_TABLES.has(table);
  const ok = expectBlocked ? blocked : !error;
  report(
    `update ${table}`,
    ok,
    error
      ? `blockiert (${error.code})`
      : expectBlocked
        ? "ERLAUBT – Härtung fehlt"
        : "erlaubt (erwartet)"
  );
}

console.log(`\nErgebnis: ${failed ? "HÄRTUNG AUSSTEHEND/FEHLERHAFT" : "GEHÄRTET"}`);
process.exit(failed ? 1 : 0);
