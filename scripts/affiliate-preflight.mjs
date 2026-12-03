#!/usr/bin/env node
// Read-only Preflight für das SEPARATE Affiliate-Supabase-Projekt.
// Prüft Umgebungsvariablen (nur Namen/Präsenz, niemals Werte) und führt
// ausschließlich lesende Datenbankprüfungen aus. Keine Writes, keine
// Shopify-Zugriffe, keine Änderungen.
//
// Aufruf: node scripts/affiliate-preflight.mjs
// Env-Quelle: Prozessumgebung (lokal z. B. über eine nicht committete
// .env.local laden; niemals Schlüssel in Chat, Code oder Logs).

import { createClient } from "@supabase/supabase-js";

const REQUIRED_ENV = [
  "AFFILIATE_SUPABASE_URL",
  "AFFILIATE_SUPABASE_SERVICE_ROLE_KEY",
  "AFFILIATE_SHOPIFY_WEBHOOK_SECRET",
  "AFFILIATE_SHOPIFY_SHOP_DOMAINS",
  "AFFILIATE_EMAIL_HASH_PEPPER",
];

const EXPECTED_TABLES = [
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

const results = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failed = true;
}

// 1. Env-Präsenz (nur Namen, keine Werte)
for (const name of REQUIRED_ENV) {
  check(`env ${name}`, Boolean(process.env[name]), "gesetzt?");
}

// 2. Trennungs-Guard: Affiliate-Projekt darf niemals das
//    Poise-Connect-Projekt sein.
const affiliateUrl = process.env.AFFILIATE_SUPABASE_URL || "";
const mainUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
if (affiliateUrl && mainUrl) {
  check(
    "Trennung von Poise-Connect-DB",
    affiliateUrl.trim().replace(/\/$/, "") !== mainUrl.trim().replace(/\/$/, ""),
    "AFFILIATE_SUPABASE_URL muss sich von NEXT_PUBLIC_SUPABASE_URL unterscheiden"
  );
}
if (
  process.env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY &&
  process.env.SUPABASE_SERVICE_ROLE_KEY
) {
  check(
    "Service-Role-Key getrennt",
    process.env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY !==
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Affiliate-Key darf nicht der Poise-Connect-Key sein"
  );
}

// 3. Shadow-Modus-Guard für Phase 2
const shadow = String(process.env.AFFILIATE_SHADOW_MODE ?? "true")
  .trim()
  .toLowerCase();
check(
  "Shadow-Modus aktiv",
  !["false", "0", "no"].includes(shadow),
  "AFFILIATE_SHADOW_MODE darf in Phase 2 nicht deaktiviert sein"
);

// 4. Read-only-Datenbankprüfung (nur wenn Zugangsdaten vorhanden)
if (affiliateUrl && process.env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY) {
  const supabase = createClient(
    affiliateUrl,
    process.env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );

  for (const table of EXPECTED_TABLES) {
    try {
      const { error } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true });
      check(`Tabelle ${table}`, !error, error ? error.code || "FEHLER" : "ok");
    } catch {
      check(`Tabelle ${table}`, false, "VERBINDUNG_FEHLGESCHLAGEN");
    }
  }

  try {
    const { data, error } = await supabase
      .from("program_settings")
      .select("key")
      .order("key");
    const keys = (data || []).map((row) => row.key);
    const expectedKeys = [
      "referral_reward_percent",
      "referral_reward_validity_days",
      "referral_reward_wait_days",
      "tracking_window_days",
    ];
    check(
      "program_settings Seed",
      !error && expectedKeys.every((key) => keys.includes(key)),
      `gefunden: ${keys.join(", ") || "keine"}`
    );
  } catch {
    check("program_settings Seed", false, "VERBINDUNG_FEHLGESCHLAGEN");
  }
} else {
  check("Datenbankprüfung", false, "übersprungen – Zugangsdaten fehlen");
}

// Bericht
console.log("\nAffiliate-Preflight (read-only)\n================================");
for (const { name, ok, detail } of results) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` – ${detail}` : ""}`);
}
console.log(
  `\nErgebnis: ${failed ? "NICHT BEREIT" : "BEREIT"} (${
    results.filter((r) => r.ok).length
  }/${results.length} Prüfungen bestanden)`
);
process.exit(failed ? 1 : 0);
