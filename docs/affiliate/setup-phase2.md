# Affiliate-System – Phase 2: Anbindung (Einrichtungsanleitung)

Stand: 2026-12-03. Ergänzt [foundation.md](./foundation.md).

**Status: Vorbereitet, aber noch KEINE externe Ressource angelegt.**
Jeder Schritt mit ⛔ erfordert eine ausdrückliche Freigabe des Betreibers und
wird von diesem selbst in den jeweiligen Dashboards ausgeführt. Geheime
Schlüssel werden niemals im Chat, im Repository oder in Logs weitergegeben.

## Verifizierter Ausgangszustand (read-only geprüft, 03.12.2026)

- `shop.mypoise.de` ist ein Shopify-Storefront (Shopify-CDN, `/cart.js`
  erreichbar). Shopify setzt das Consent-Cookie `_shopify_cmp` mit
  `domain=mypoise.de` – die geteilte Root-Domain für das Tracking aus
  [foundation.md](./foundation.md) ist damit produktiv bestätigt.
- Es existieren keinerlei `AFFILIATE_*`-Zugangsdaten: weder in der lokalen
  Umgebung noch in `.env`-Dateien. `.env.example` listet jetzt alle Namen.
- Supabase- und Vercel-CLI sind in der Entwicklungsumgebung nicht
  installiert; alle externen Schritte laufen über die Web-Dashboards des
  Betreibers.

## Schritt A – Supabase (⛔ Freigabe erforderlich)

1. Auf [supabase.com](https://supabase.com) ein **neues, separates Projekt**
   anlegen (Organisation Poise, Region EU, z. B. Frankfurt). Niemals das
   bestehende Poise-Connect-Projekt verwenden.
2. Im SQL-Editor des neuen Projekts die Migration
   `supabase-affiliate/migrations/20261122000000_affiliate_foundation.sql`
   vollständig ausführen (eine Transaktion; bei Fehler bricht alles zurück).
3. Zugangsdaten ablesen unter **Project Settings → API**:
   - Project URL → `AFFILIATE_SUPABASE_URL`
   - `service_role`-Key → `AFFILIATE_SUPABASE_SERVICE_ROLE_KEY`
4. Beide Werte ausschließlich direkt in Vercel (Schritt C) bzw. in eine
   lokale, nicht committete `.env.local` eintragen.

## Schritt B – Shopify (⛔ Freigabe erforderlich)

1. Custom App anlegen: Shopify-Admin → **Einstellungen → Apps und
   Vertriebskanäle → Apps entwickeln → App erstellen** (Name z. B.
   „Poise Affiliate“).
2. **Admin-API-Zugriffsbereiche**: nur `read_orders`. (`write_discounts`
   erst in der späteren Rabattcode-Phase ergänzen.)
3. App installieren; danach anzeigen/notieren:
   - **Admin-API-Zugriffstoken** → `AFFILIATE_SHOPIFY_ADMIN_TOKEN`
     (wird nur einmal angezeigt)
   - **API-Geheimschlüssel (API secret key)** →
     `AFFILIATE_SHOPIFY_WEBHOOK_SECRET`
   - Die `*.myshopify.com`-Domain des Shops →
     `AFFILIATE_SHOPIFY_MYSHOPIFY_DOMAIN` und (identisch) in
     `AFFILIATE_SHOPIFY_SHOP_DOMAINS`
4. Dabei prüfen und notieren (Offener Punkt aus Phase 1): wird die
   Käufer-E-Mail im Order-Payload für diese Admin-erstellte Custom App
   ausgegeben (Protected Customer Data Level 2, „varies by plan“)? Falls
   redigiert: Attribution funktioniert weiter, nur Eigenempfehlungs-/
   Erstbestellprüfung ist eingeschränkt.
5. **Webhook-Registrierung** erst nach Schritt C/D über das vorbereitete
   Skript (API-erstellt, damit die HMAC-Signatur zum App-Secret passt):

   ```bash
   npm run affiliate:webhooks            # read-only: bestehende anzeigen
   npm run affiliate:webhooks -- --apply # ⛔ legt fehlende Themen an
   ```

   Wichtig: Webhooks aus dem Shopify-Admin-UI („Einstellungen →
   Benachrichtigungen“) werden mit einem ANDEREN Secret signiert und passen
   nicht zur HMAC-Prüfung der Route – nicht verwenden.

## Schritt C – Vercel (⛔ Freigabe erforderlich)

Unter **Project Settings → Environment Variables** (Poise-Connect-Projekt)
alle Variablen aus dem Affiliate-Block der `.env.example` setzen –
serverseitig, ohne `NEXT_PUBLIC_`-Präfix, für die gewünschten Environments:

- `AFFILIATE_EMAIL_HASH_PEPPER` einmalig lokal erzeugen und direkt in das
  Vercel-Feld einfügen (nie in Chat/Repo):

  ```bash
  openssl rand -hex 32
  ```

  Ein späterer Wechsel entwertet bestehende Hash-Verknüpfungen.
- `AFFILIATE_SHADOW_MODE` bleibt `true` (bzw. ungesetzt = Default `true`).
- `AFFILIATE_WEBHOOK_CALLBACK_URL` zeigt auf die Deployment-URL der Route
  `/api/affiliate/webhooks/shopify` (siehe Schritt D).

## Schritt D – Shadow-Test ohne Production-Deployment (Empfehlung)

Der Webhook-Eingang braucht eine öffentlich erreichbare HTTPS-URL. Statt
eines Production-Deployments:

1. ⛔ Den Branch `feat/affiliate-foundation` als **Vercel
   Preview-Deployment** bereitstellen (Push des Branches; kein Merge).
2. Prüfen, dass die **Deployment Protection** für dieses Preview die Route
   nicht blockiert (Shopify sendet ohne Vercel-Auth-Cookies). Falls
   Protection aktiv ist: für den Test eine Protection-Ausnahme (z. B.
   „Protection Bypass for Automation“) nur für diese Route/dieses
   Deployment erwägen – gesonderte Entscheidung.
3. `AFFILIATE_WEBHOOK_CALLBACK_URL` auf die Preview-URL setzen und die
   Webhooks per Skript registrieren (Schritt B.5).
4. Testablauf (nur Shadow-Daten, keine Provisionen/Codes):
   - Shopify-Admin → Webhook-Testzustellung oder eine Testbestellung im
     Shop (z. B. 100 %-Rabatt-Testprodukt, sofort storniert).
   - `npm run affiliate:preflight` (read-only) gegen das Affiliate-Projekt.
   - In Supabase (Affiliate-Projekt) prüfen: `shopify_webhook_events`
     enthält die Zustellung mit `status='processed'`, `shopify_orders`
     den redigierten Bestellzustand; `commission_entries` und
     `reward_discount_codes` bleiben leer.
5. Nach dem Test: Callback-URL auf die endgültige URL umstellen
   (`https://app.mypoise.de/...` erst nach Merge + Production-Deployment,
   beides gesondert freizugeben).

## Prüfwerkzeuge (bereits vorhanden, read-only by default)

| Kommando | Wirkung |
|---|---|
| `npm run affiliate:preflight` | Read-only: Env-Präsenz (nur Namen), Trennungs-Guard gegen die Poise-Connect-DB, Shadow-Modus-Guard, Tabellen-/Seed-Prüfung im Affiliate-Projekt |
| `npm run affiliate:webhooks` | Read-only: listet bestehende Webhook-Subscriptions der App |
| `npm run affiliate:webhooks -- --apply` | ⛔ legt fehlende Subscriptions an (nur nach Freigabe) |

## Abgrenzung

- Keine Änderungen an Poise-Connect-Datenbank, Coach-Abrechnung, sevDesk,
  Matching, Kalender oder bestehenden Vercel-Crons.
- Compliance-Webhooks (`customers/redact` u. a.) werden erfasst
  (`COMPLIANCE_RECORDED`); die Lösch-/Redaktionsroutine ist Teil des noch
  nicht freigegebenen Löschkonzepts (`docs/legal/loeschkonzept-entwurf.md`,
  separater Entwurf) und vor dem Live-Gang festzulegen.
