-- Read-only-Sicherheitsverifikation für das SEPARATE Affiliate-Supabase-
-- Projekt. Im SQL-Editor des Affiliate-Projekts ausführen (nur SELECTs,
-- keinerlei Änderungen). Erwartungen nach ausgeführter Härtungsmigration
-- 20261203000000_affiliate_security_hardening.sql in den Kommentaren.

-- 1. RLS aktiv auf allen 13 Tabellen (erwartet: 13 Zeilen, rls_enabled=true,
--    rls_forced=false).
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- 2. RLS-Policies (erwartet: je Tabelle genau eine FOR-ALL-Policy für
--    service_role, qual/with_check = true; keine Policies für anon oder
--    authenticated).
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. Tatsächliche Tabellenrechte (erwartet: service_role nur SELECT/INSERT/
--    UPDATE; auf affiliate_audit_log, click_events und
--    partner_commission_rate_periods nur SELECT/INSERT; nirgends DELETE
--    oder TRUNCATE; keine Rechte für anon, authenticated oder PUBLIC).
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
group by table_name, grantee
order by table_name, grantee;

-- 4. Funktionsrechte (erwartet: kein EXECUTE für anon/authenticated/PUBLIC
--    auf affiliate_touch_updated_at und
--    affiliate_guard_commission_entry_update).
select p.proname,
       coalesce(a.grantee::text, '(keine expliziten Grants)') as grantee,
       a.privilege_type
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
left join lateral aclexplode(p.proacl) acl on true
left join lateral (
  select pg_get_userbyid(acl.grantee) as grantee, acl.privilege_type
) a on true
where n.nspname = 'public'
  and p.proname like 'affiliate%'
order by p.proname, grantee;

-- 5. Default-Privileges (erwartet nach Härtung: der Eintrag für Tabellen in
--    public enthält für service_role kein DELETE/TRUNCATE mehr).
select pg_get_userbyid(d.defaclrole) as creator_role,
       n.nspname as schema_name,
       d.defaclobjtype as object_type,
       d.defaclacl as default_acl
from pg_default_acl d
left join pg_namespace n on n.oid = d.defaclnamespace
order by creator_role, schema_name, object_type;

-- 6. Trigger auf commission_entries (erwartet: touch_updated_at UND
--    commission_entries_guard_immutable).
select event_object_table, trigger_name, action_timing, event_manipulation
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;
