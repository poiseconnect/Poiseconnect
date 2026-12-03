-- Affiliate-Sicherheitshärtung (nachträgliche Migration) für das SEPARATE
-- Affiliate-Supabase-Projekt. NIEMALS gegen die Poise-Connect-Datenbank
-- ausführen. Ausführung nur manuell durch den Betreiber nach Freigabe.
--
-- Hintergrund (verifiziert per Null-Effekt-Proben am 03.12.2026):
-- Die Foundation-Migration hat service_role explizit nur SELECT/INSERT/UPDATE
-- gewährt, aber die Supabase-Default-Privileges vergeben für neue Tabellen
-- zusätzlich automatisch ALL (inkl. DELETE/TRUNCATE) an service_role. Dieser
-- implizite Grant wurde nie entzogen. Außerdem erhielten auch strikt
-- unveränderliche Tabellen (Audit-Log, Klick-Events, historisierte
-- Provisionssätze) ein UPDATE-Recht.
--
-- Diese Migration ist idempotent erneut ausführbar und verändert keine Daten.

begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- ---------------------------------------------------------------------------
-- 1. DELETE/TRUNCATE für service_role auf allen Tabellen entziehen.
--    Das System ist append-only: Korrekturen erfolgen als Gegenbuchung
--    (commission_entries.entry_type = 'reversal') oder Statuswechsel.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'affiliate_partners',
    'partner_commission_rate_periods',
    'referral_customers',
    'referral_links',
    'click_events',
    'shopify_webhook_events',
    'shopify_orders',
    'order_attributions',
    'payouts',
    'commission_entries',
    'reward_discount_codes',
    'program_settings',
    'affiliate_audit_log'
  ]
  loop
    execute format(
      'revoke delete, truncate on table %I from service_role', t);
  end loop;
end;
$$;

-- Default-Privileges-Falle für künftige Tabellen schließen: neue Tabellen
-- (SQL-Editor läuft als postgres) erhalten kein implizites DELETE/TRUNCATE
-- mehr für service_role. Künftige Migrationen vergeben Rechte explizit.
alter default privileges in schema public
  revoke delete, truncate on tables from service_role;

-- ---------------------------------------------------------------------------
-- 2. UPDATE auf strikt unveränderlichen Tabellen entziehen.
--    Kein Codepfad aktualisiert diese Tabellen; sie besitzen bewusst keinen
--    updated_at-Trigger.
--    - affiliate_audit_log: Audit-Einträge sind unveränderlich.
--    - click_events: Ereignisse sind unveränderlich.
--    - partner_commission_rate_periods: Sätze werden nie rückwirkend
--      umgeschrieben; Änderungen = neue Periode mit neuem valid_from.
-- ---------------------------------------------------------------------------

revoke update on table affiliate_audit_log from service_role;
revoke update on table click_events from service_role;
revoke update on table partner_commission_rate_periods from service_role;

-- ---------------------------------------------------------------------------
-- 3. Provisions-Ledger: finanzielle Felder gegen In-Place-Änderungen sichern.
--    UPDATE bleibt für legitime Statuswechsel (status, payout_id) erlaubt;
--    Betrags- und Zuordnungsfelder sind unveränderlich (Snapshot-Prinzip,
--    Korrektur nur als Gegenbuchung).
-- ---------------------------------------------------------------------------

create or replace function affiliate_guard_commission_entry_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.attribution_id is distinct from old.attribution_id
    or new.partner_id is distinct from old.partner_id
    or new.entry_type is distinct from old.entry_type
    or new.rate_percent_snapshot is distinct from old.rate_percent_snapshot
    or new.base_amount is distinct from old.base_amount
    or new.amount is distinct from old.amount
    or new.currency is distinct from old.currency
    or new.created_at is distinct from old.created_at
  then
    raise exception using
      errcode = 'check_violation',
      message = 'commission_entries ist append-only: unveraenderliche '
        || 'Felder duerfen nicht geaendert werden; Korrekturen als '
        || 'Gegenbuchung (entry_type = reversal) erfassen';
  end if;
  return new;
end;
$$;

revoke execute on function affiliate_guard_commission_entry_update()
  from public, anon, authenticated;

drop trigger if exists commission_entries_guard_immutable
  on commission_entries;

create trigger commission_entries_guard_immutable
  before update on commission_entries
  for each row execute function affiliate_guard_commission_entry_update();

commit;
