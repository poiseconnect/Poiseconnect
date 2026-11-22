-- Draft only; NOT a migration and NOT executed.
-- Scope is limited to the production-confirmed broad browser grants on
-- anfragen and the two confirmed legacy messaging SELECT policies/grants.
-- Review the completed production catalog report and obtain separate approval
-- before any production execution.

begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';

do $$
declare
  target_table text;
  table_oid regclass;
  browser_role text;
  privilege text;
begin
  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    table_oid := to_regclass('public.' || target_table);
    if table_oid is null then
      raise exception 'Required relation public.% is missing', target_table;
    end if;
    if not (select relrowsecurity from pg_catalog.pg_class where oid = table_oid) then
      raise exception 'RLS must remain enabled on public.%', target_table;
    end if;
  end loop;

  -- A selectable view can expose owner-readable rows despite base-table
  -- revokes. Require review of any direct or transitive browser-readable view.
  if exists (
    with recursive dependent_views(view_oid) as (
      select rewrite.ev_class
      from pg_catalog.pg_depend dependency
      join pg_catalog.pg_rewrite rewrite on rewrite.oid = dependency.objid
      join pg_catalog.pg_class view_class on view_class.oid = rewrite.ev_class
      where view_class.relkind in ('v', 'm')
        and dependency.refobjid in (
          'public.anfragen'::regclass,
          'public.request_conversations'::regclass,
          'public.request_messages'::regclass
        )
      union
      select rewrite.ev_class
      from pg_catalog.pg_depend dependency
      join pg_catalog.pg_rewrite rewrite on rewrite.oid = dependency.objid
      join pg_catalog.pg_class view_class on view_class.oid = rewrite.ev_class
      join dependent_views parent_view on parent_view.view_oid = dependency.refobjid
      where view_class.relkind in ('v', 'm')
    )
    select 1
    from dependent_views dependent
    where pg_catalog.has_table_privilege('anon', dependent.view_oid, 'SELECT')
       or pg_catalog.has_table_privilege('authenticated', dependent.view_oid, 'SELECT')
       or pg_catalog.has_any_column_privilege('anon', dependent.view_oid, 'SELECT')
       or pg_catalog.has_any_column_privilege('authenticated', dependent.view_oid, 'SELECT')
  ) then
    raise exception 'Browser-selectable view depending on protected tables needs review';
  end if;

  -- Do not repeat the already-applied sessions INSERT lockdown and preserve
  -- its existing non-INSERT grants in this minimal correction.
  if pg_catalog.has_table_privilege('anon', 'public.sessions', 'INSERT')
    or pg_catalog.has_table_privilege('authenticated', 'public.sessions', 'INSERT')
    or pg_catalog.has_any_column_privilege('anon', 'public.sessions', 'INSERT')
    or pg_catalog.has_any_column_privilege('authenticated', 'public.sessions', 'INSERT') then
    raise exception 'Existing sessions INSERT lockdown is missing';
  end if;
end;
$$;

-- Preserve the reviewed production API privileges independently of PUBLIC.
-- DELETE is needed only on anfragen for admin deletion and consent rollback.
grant select, insert, update
  on table public.anfragen, public.request_conversations, public.request_messages
  to service_role;
grant delete on table public.anfragen to service_role;

-- anfragen: the production preflight confirmed broad table privileges for
-- anon/authenticated. The existing RLS policies remain enabled but are inert
-- for these roles without table/column grants. Server APIs use service_role.
revoke all privileges on table public.anfragen
  from public, anon, authenticated;

-- request_conversations/request_messages: revoke the confirmed authenticated
-- SELECT path. The current dashboard reads through an authenticated API route;
-- that server route uses service_role and performs its own authorization.
revoke all privileges on table public.request_conversations, public.request_messages
  from public, anon, authenticated;

-- Table-level REVOKE does not remove existing per-column ACLs.
do $$
declare
  target_table text;
  column_row record;
begin
  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    for column_row in
      select attribute.attname
      from pg_catalog.pg_attribute attribute
      where attribute.attrelid = ('public.' || target_table)::regclass
        and attribute.attnum > 0
        and not attribute.attisdropped
    loop
      execute format(
        'revoke select (%1$I), insert (%1$I), update (%1$I), references (%1$I) '
        'on table public.%2$I from public, anon, authenticated',
        column_row.attname,
        target_table
      );
    end loop;
  end loop;
end;
$$;

-- The old policies authorize by historical conversation owner only. Removing
-- them prevents a later accidental SELECT grant from restoring that path.
-- No replacement browser policy is needed for the current API-backed UI.
drop policy if exists "coaches read own request conversations"
  on public.request_conversations;
drop policy if exists "coaches read own request messages"
  on public.request_messages;

-- Fail closed if direct table/column access remains, or if this draft altered
-- the separately applied sessions INSERT protection.
do $$
declare
  target_table text;
  browser_role text;
  privilege text;
  table_oid regclass;
  table_privileges text[] := array[
    'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'
  ];
  column_privileges text[] := array[
    'SELECT', 'INSERT', 'UPDATE', 'REFERENCES'
  ];
begin
  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    table_oid := ('public.' || target_table)::regclass;
    foreach browser_role in array array['anon', 'authenticated'] loop
      foreach privilege in array table_privileges loop
        if pg_catalog.has_table_privilege(browser_role, table_oid, privilege) then
          raise exception 'Table privilege % remains for % on public.%',
            privilege, browser_role, target_table;
        end if;
      end loop;
      foreach privilege in array column_privileges loop
        if pg_catalog.has_any_column_privilege(browser_role, table_oid, privilege) then
          raise exception 'Column privilege % remains for % on public.%',
            privilege, browser_role, target_table;
        end if;
      end loop;
    end loop;
  end loop;

  -- The API continues to use service_role. Guard against losing any of the
  -- CRUD privileges the existing server routes need if service_role inherits
  -- an ACL through PUBLIC or another role.
  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    table_oid := ('public.' || target_table)::regclass;
    foreach privilege in array array['SELECT', 'INSERT', 'UPDATE'] loop
      if not pg_catalog.has_table_privilege('service_role', table_oid, privilege) then
        raise exception 'Required service_role privilege % is missing on public.%',
          privilege, target_table;
      end if;
    end loop;
  end loop;

  if not pg_catalog.has_table_privilege('service_role', 'public.anfragen', 'DELETE') then
    raise exception 'Required service_role privilege DELETE is missing on public.anfragen';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_roles
    where rolname = 'service_role' and rolbypassrls
  ) then
    raise exception 'service_role BYPASSRLS property changed';
  end if;

  if pg_catalog.has_table_privilege('anon', 'public.sessions', 'INSERT')
    or pg_catalog.has_table_privilege('authenticated', 'public.sessions', 'INSERT')
    or pg_catalog.has_any_column_privilege('anon', 'public.sessions', 'INSERT')
    or pg_catalog.has_any_column_privilege('authenticated', 'public.sessions', 'INSERT') then
    raise exception 'Existing sessions INSERT lockdown no longer holds';
  end if;
end;
$$;

commit;
