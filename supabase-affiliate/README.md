# Affiliate-Datenbank (separates Supabase-Projekt)

Dieses Verzeichnis enthält die Migrationen für das **separate** Supabase-Projekt
des Poise Affiliate- und Empfehlungssystems.

## Verbindliche Regeln

- Diese Migrationen dürfen **niemals** gegen die bestehende
  Poise-Connect-Produktionsdatenbank ausgeführt werden. Sie liegen bewusst
  außerhalb von `supabase/migrations/`, damit kein Tooling sie dort aufnimmt.
- Die Ausführung erfolgt ausschließlich manuell durch den Betreiber im
  Affiliate-Supabase-Projekt – erst nach ausdrücklicher Freigabe.
- Es werden keine personenbezogenen Klartextdaten von Käuferinnen und Käufern
  gespeichert. E-Mail-Adressen existieren nur als HMAC-SHA256-Hash mit
  serverseitigem Pepper (`AFFILIATE_EMAIL_HASH_PEPPER`).
- Sicherheitsmuster wie in `docs/generated/database-security.md`:
  RLS auf allen Tabellen, vollständiger Rechteentzug für
  `public`/`anon`/`authenticated`, explizite `service_role`-Grants und
  -Policies, Funktions-EXECUTE-Lockdown (Supabase-Default-Privileges-Falle).
- Browser-Clients greifen niemals direkt auf diese Datenbank zu; alle Lese-
  und Schreibpfade laufen über serverseitige API-Routen mit dem
  Service-Role-Key des Affiliate-Projekts.

## Status

`20261122000000_affiliate_foundation.sql` ist entworfen und lokal getestet
(Contract-Tests), aber **nicht angewendet** – es existiert noch kein
Affiliate-Supabase-Projekt. Einrichtung siehe
[docs/affiliate/foundation.md](../docs/affiliate/foundation.md).
