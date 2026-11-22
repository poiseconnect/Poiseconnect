# Affiliate-System – Phase 1: Technisches Fundament

Stand: 2026-11-22. Phase 1 ist lokal implementiert und getestet.
**Nichts davon ist deployt, migriert oder mit Shopify verbunden.**

## Systemzuschnitt und Domains

```text
mypoise.de            WordPress (Raidboxes) – Content, Coach-Seiten
shop.mypoise.de       Shopify-Shop
app.mypoise.de        Poise Connect (diese App) – inkl. Affiliate-Backend
affiliate.mypoise.de  geplant: externes Partnerportal (noch nicht vorhanden)
```

Tracking-Konsequenzen aus der Domainstruktur:

- `mypoise.de` und `shop.mypoise.de` teilen die Root-Domain. Ein First-Party-
  Cookie mit `Domain=.mypoise.de` ist damit auf beiden Seiten lesbar.
- Affiliate-Links können wahlweise direkt auf `shop.mypoise.de/?ref=CODE`
  oder auf WordPress-Inhalte zeigen. Beim Übergang WordPress → Shop muss der
  `ref`-Parameter an Shop-Links angehängt oder aus dem `.mypoise.de`-Cookie
  gelesen werden (kleines Snippet in beiden Systemen, folgt in Phase 2).
- Im Shopify-Theme schreibt ein Snippet den `ref`-Wert als Cart-Attribut
  `poise_ref` (`/cart/update.js`). Shopify übernimmt Cart-Attribute als
  `note_attributes` in die Bestellung; dort liest sie der Webhook-Eingang.
- Die Webhook-Header tragen die `*.myshopify.com`-Domain, nicht
  `shop.mypoise.de`; die Allowlist-Variable erwartet deshalb die
  myshopify-Domain (im Shopify-Admin ablesbar, noch zu bestätigen).
- Cookie-Lebensdauer (Standard 30 Tage, Last-Click) ist in
  `program_settings.tracking_window_days` konfigurierbar. Die
  Consent-Pflicht (TTDSG/DSGVO) für dieses Cookie ist vor Phase 2 juristisch
  zu klären; der codebasierte Attributionsweg (persönliche Rabattcodes)
  funktioniert ohne Cookie.

## Modulstruktur (Phase 1)

| Datei | Zweck |
|---|---|
| `app/api/affiliate/webhooks/shopify/route.js` | Webhook-Eingang: HMAC über Raw Body, Shop-Domain-Allowlist, Header-/JSON-Validierung |
| `app/lib/affiliate/config.js` | Env-Konfiguration, Shadow-Modus-Default |
| `app/lib/affiliate/supabaseClient.js` | Service-Role-Client für das **separate** Affiliate-Supabase-Projekt |
| `app/lib/affiliate/shopifyWebhook.js` | HMAC-Verifikation (timing-safe), Header-Metadaten, Payload-Redaktion (Whitelist, E-Mail nur als Hash) |
| `app/lib/affiliate/orderState.js` | Monotone, reihenfolgeunabhängige Order-Zustandslogik inkl. Refund-Dedup |
| `app/lib/affiliate/attribution.js` | Attributionsregeln: `poise_ref`-Cart-Attribut vor Rabattcode, Eigenempfehlungs-Ablehnung |
| `app/lib/affiliate/ledger.js` | Reine Provisionsberechnung (Satz-Historisierung, Reversals); im Shadow-Modus **nicht** angebunden |
| `app/lib/affiliate/repo.js` | Dünne Datenzugriffsschicht (in Tests durch Fake ersetzt) |
| `app/lib/affiliate/processWebhook.js` | Orchestrierung: Dedup, Zustandsmaschine, Attributionskandidaten, Fehlerbehandlung |
| `app/lib/affiliate/emailHash.js` | HMAC-SHA256-Hashing von Käufer-E-Mails (Pepper) |
| `supabase-affiliate/migrations/…_affiliate_foundation.sql` | Vollständiges Schema des separaten Projekts |

Das Modul importiert aus dem Bestand nur den `json`-Helper
(`app/api/_lib/server.js`). Es berührt keine Poise-Connect-Tabellen, keine
Coach-Abrechnung, kein sevDesk, kein Matching und keinen Kalender.

## Shadow-Modus

Fest verdrahtete Phase-1-Garantie (zusätzlich zur Env-Variable):

- Gespeichert werden nur: redigierte Webhook-Ereignisse, Bestellzustände und
  Attributions-**Kandidaten** (`status = 'candidate'` bzw. `'rejected'`).
- Es entstehen niemals Provisionsbuchungen, Rabattcodes, Auszahlungen oder
  Shopify-Schreibzugriffe – der Code dafür ist bewusst nicht an den
  Webhook-Pfad angebunden.
- `AFFILIATE_SHADOW_MODE` (Default `true`) ist die spätere Freigabe-Schranke;
  das Umschalten allein aktiviert in Phase 1 nichts.

## Webhook-Verhalten

- Signatur: `X-Shopify-Hmac-Sha256`, HMAC-SHA256 (Base64) über den Raw Body
  mit dem App-Client-Secret, timing-safe verglichen; ungültig → HTTP 401.
- Shop-Domain-Allowlist; unbekannte Domain → HTTP 401.
- Dedup über `X-Shopify-Webhook-Id` (Unique-Index); Duplikat → HTTP 200.
- Themen: `orders/create`, `orders/updated`, `orders/paid`,
  `orders/cancelled`, `refunds/create`. Andere Themen werden als `skipped`
  protokolliert (Compliance-Themen als `COMPLIANCE_RECORDED`; das
  Löschkonzept dafür folgt vor dem Live-Gang).
- Reihenfolge: Webhooks treffen mehrfach und unsortiert ein. Statusfelder
  werden nur aus neueren Ereignissen übernommen (`updated_at`-Vergleich),
  additive Fakten (paid_at, cancelled_at, Refunds per Refund-ID-Dedup)
  reihenfolgeunabhängig angewendet. Ein Refund vor dem Order-Ereignis legt
  eine Minimalzeile an.
- Fehlerbehandlung: Nach erfolgreicher Persistierung des Ereignisses werden
  Verarbeitungsfehler am Ereignis markiert (`status='error'`, nur statische
  Fehlercodes) und mit HTTP 200 quittiert – ein Shopify-Retry endet sonst nur
  im Dedup. Nur Fehler **vor** der Persistierung führen zu HTTP 5xx und damit
  zu einem echten Retry. Shopify löscht Subscriptions nach 8 Fehlschlägen;
  eine Reconciliation (Cron) folgt in einer späteren Phase.

## Datenschutz

- Käufer-E-Mails werden ausschließlich als HMAC-SHA256-Hash mit serverseitigem
  Pepper verarbeitet (`AFFILIATE_EMAIL_HASH_PEPPER`); Klartext wird weder
  gespeichert noch geloggt.
- Gespeicherte Payloads sind Whitelist-redigiert: keine Namen, Adressen,
  Telefonnummern, Line Items.
- Klick-Ereignisse enthalten keine IP-Adressen und keine User-Agents.
- Die Affiliate-Datenbank ist ein separates Supabase-Projekt ohne jede
  Verbindung zu Klienten- oder Gesundheitsdaten; Browserrollen haben keinerlei
  Rechte (RLS + vollständiger Grant-Entzug, nur `service_role`).

## Umgebungsvariablen (alle serverseitig, niemals `NEXT_PUBLIC_`)

| Variable | Zweck |
|---|---|
| `AFFILIATE_SUPABASE_URL` | URL des separaten Affiliate-Supabase-Projekts |
| `AFFILIATE_SUPABASE_SERVICE_ROLE_KEY` | Service-Role-Key des Affiliate-Projekts (nur Server) |
| `AFFILIATE_SHOPIFY_WEBHOOK_SECRET` | Client Secret der Shopify-App für die HMAC-Prüfung |
| `AFFILIATE_SHOPIFY_SHOP_DOMAINS` | Kommagetrennte Allowlist erlaubter `X-Shopify-Shop-Domain`-Werte (myshopify-Domain) |
| `AFFILIATE_EMAIL_HASH_PEPPER` | Pepper für E-Mail-Hashing (einmal erzeugen; ein Wechsel entwertet bestehende Hash-Verknüpfungen) |
| `AFFILIATE_SHADOW_MODE` | `true` (Default) = Shadow-Modus; Umschalten wird erst mit der späteren Live-Freigabe relevant |

Keine dieser Variablen ist bisher in Vercel gesetzt (ausdrückliche Freigabe
erforderlich).

## Shopify-Einrichtung (noch NICHT durchgeführt – Freigabe erforderlich)

1. Custom App im Shopify-Admin anlegen (keine App-Store-App nötig).
2. Admin-API-Scopes: `read_orders` (Phase 1/2); `write_discounts` erst für
   Modell B (Rabattcode-Erstellung, spätere Phase); optional `read_customers`.
3. Prüfen, ob Protected Customer Data (Level 2: E-Mail) für Admin-erstellte
   Custom Apps im vorliegenden Tarif verfügbar ist („varies by plan“).
   Fallback ohne E-Mail: Attribution funktioniert weiter, nur
   Eigenempfehlungs-/Erstbestellprüfung ist eingeschränkt.
4. Webhook-Subscriptions auf
   `https://app.mypoise.de/api/affiliate/webhooks/shopify`:
   `orders/create`, `orders/updated`, `orders/paid`, `orders/cancelled`,
   `refunds/create`.
5. Webhook-Signaturschlüssel (Client Secret) als
   `AFFILIATE_SHOPIFY_WEBHOOK_SECRET` hinterlegen; myshopify-Domain in
   `AFFILIATE_SHOPIFY_SHOP_DOMAINS` eintragen.
6. Theme-Snippet (`?ref` → Cart-Attribut `poise_ref`) folgt in Phase 2 als
   separat freizugebende Shopify-Änderung.

## Supabase-Einrichtung (noch NICHT durchgeführt – Freigabe erforderlich)

1. Neues, separates Supabase-Projekt anlegen (EU-Region).
2. `supabase-affiliate/migrations/20261122000000_affiliate_foundation.sql`
   dort manuell ausführen (niemals gegen die Poise-Connect-Datenbank).
3. URL und Service-Role-Key als `AFFILIATE_SUPABASE_URL` /
   `AFFILIATE_SUPABASE_SERVICE_ROLE_KEY` in Vercel hinterlegen (nur Server).
4. Backup-/Restore-Verfahren analog `docs/operations/database-backup.md`
   festlegen.

## Tests

- `tests/api/affiliateShopifyWebhookRoute.test.js` – HMAC gültig/ungültig/
  fehlend, Domain-Allowlist, Headerpflicht, JSON-Validierung, 503 bei
  Fehlkonfiguration, 200-Quittung persistierter Fehler, 500 vor Persistierung.
- `tests/lib/affiliateWebhookProcessing.test.js` – Dedup, Skip, Redaktion,
  Attributionsvorrang, Eigenempfehlung, Out-of-order, Refund-vor-Order,
  Refund-Dedup, Shadow-Garantie, Fehlercode-Härtung.
- `tests/lib/affiliateLedger.test.js` – Europe/Vienna-Datumsauflösung,
  Satz-Historisierung ohne stillen Default, Centrundung, anteilige und
  gekappte Reversals.

Alle Tests verwenden ausschließlich künstliche Daten.
