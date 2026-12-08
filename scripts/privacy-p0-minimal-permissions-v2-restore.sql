-- Prepared restoration only. Never run in production without explicit approval.
-- Recreates only the confirmed pre-V2 table ACLs and the two messaging policies.
-- Assumes V2 completed, no intervening ACL/policy changes, and execution as
-- postgres (the confirmed original grantor). Any mismatch aborts the transaction.

begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';

do $$
declare
  target_table text;
  table_oid regclass;
begin
  if current_user <> 'postgres' then
    raise exception 'RESTORE_ABORTED: execute as the original grantor postgres';
  end if;

  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    table_oid := to_regclass('public.' || target_table);
    if table_oid is null then
      raise exception 'RESTORE_ABORTED: public.% is missing', target_table;
    end if;
    if not (select relrowsecurity from pg_catalog.pg_class where oid = table_oid) then
      raise exception 'RESTORE_ABORTED: RLS is not enabled on public.%', target_table;
    end if;
    if exists (
      select 1
      from pg_catalog.pg_attribute a
      where a.attrelid = table_oid and a.attnum > 0
        and not a.attisdropped and a.attacl is not null
    ) then
      raise exception 'RESTORE_ABORTED: unexpected column ACL on public.%', target_table;
    end if;
  end loop;

  if exists (
    select 1 from pg_catalog.pg_policy p
    where p.polrelid in (
      'public.request_conversations'::regclass,
      'public.request_messages'::regclass
    )
      and p.polname in (
        'coaches read own request conversations',
        'coaches read own request messages'
      )
  ) then
    raise exception 'RESTORE_ABORTED: legacy policy name already exists';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_roles
    where rolname = 'service_role' and rolbypassrls
  ) then
    raise exception 'RESTORE_ABORTED: service_role BYPASSRLS is missing';
  end if;
end;
$$;

-- PostgreSQL 17 ALL table privileges, with no grant option. The original
-- grantor for every supplied ACL entry was postgres.
grant select, insert, update, delete, truncate, references, trigger, maintain
  on table public.anfragen to anon, authenticated;
grant select on table public.request_conversations, public.request_messages
  to authenticated;

create policy "coaches read own request conversations"
  on public.request_conversations
  as permissive
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.team_members member
      where member.id = request_conversations.therapist_id
        and member.user_id = auth.uid()
        and member.active = true
        and member.role = 'therapist'
    )
  );

create policy "coaches read own request messages"
  on public.request_messages
  as permissive
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.request_conversations conversation
      join public.team_members member on member.id = conversation.therapist_id
      where conversation.id = request_messages.conversation_id
        and member.user_id = auth.uid()
        and member.active = true
        and member.role = 'therapist'
    )
  );

do $$
declare
  target_table text;
  table_oid regclass;
begin
  -- Compare the complete direct table ACL as unordered grant tuples, including
  -- grantor, grant option, PUBLIC, and PostgreSQL 17's MAINTAIN privilege.
  foreach target_table in array array[
    'anfragen', 'request_conversations', 'request_messages'
  ] loop
    table_oid := ('public.' || target_table)::regclass;
    if exists (
      with expected(grantee, privilege) as (
        select 'postgres'::text, x.privilege
        from unnest(array[
          'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'
        ]::text[]) x(privilege)
        union all
        select 'service_role', x.privilege
        from unnest(array[
          'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'
        ]::text[]) x(privilege)
        union all
        select 'anon', x.privilege
        from unnest(array[
          'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'
        ]::text[]) x(privilege)
        where target_table = 'anfragen'
        union all
        select 'authenticated', x.privilege
        from unnest(array[
          'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'
        ]::text[]) x(privilege)
        where target_table = 'anfragen'
        union all
        select 'authenticated', 'SELECT'::text
        where target_table in ('request_conversations', 'request_messages')
      ),
      actual as (
        select case when a.grantee = 0 then 'PUBLIC'
          else pg_catalog.pg_get_userbyid(a.grantee) end as grantee,
          a.privilege_type as privilege,
          pg_catalog.pg_get_userbyid(a.grantor) as grantor,
          a.is_grantable
        from pg_catalog.pg_class c
        cross join lateral pg_catalog.aclexplode(
          coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))
        ) a
        where c.oid = table_oid
      )
      select 1
      from expected e
      where not exists (
        select 1 from actual a
        where a.grantee = e.grantee and a.privilege = e.privilege
          and a.grantor = 'postgres' and not a.is_grantable
      )
      union all
      select 1
      from actual a
      where not exists (
        select 1 from expected e
        where e.grantee = a.grantee and e.privilege = a.privilege
      )
         or a.grantor <> 'postgres' or a.is_grantable
    ) then
      raise exception 'RESTORE_ABORTED: table ACL differs from confirmed baseline for public.%', target_table;
    end if;
  end loop;

  if exists (
    select 1
    from pg_catalog.pg_attribute a
    join pg_catalog.pg_class c on c.oid = a.attrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('anfragen', 'request_conversations', 'request_messages')
      and a.attnum > 0 and not a.attisdropped and a.attacl is not null
  ) then
    raise exception 'RESTORE_ABORTED: column ACL differs from confirmed empty baseline';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_policy p
    where p.polrelid = 'public.request_conversations'::regclass
      and p.polname = 'coaches read own request conversations'
      and p.polcmd = 'r' and p.polpermissive
      and p.polroles = array['authenticated'::regrole::oid]
      and p.polqual is not null and p.polwithcheck is null
      and md5(pg_catalog.pg_get_expr(p.polqual, p.polrelid, false))
        = '474d4cf00e26db1029f9130bc2e23ad2'
  ) then
    raise exception 'RESTORE_ABORTED: request_conversations policy verification failed';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_policy p
    where p.polrelid = 'public.request_messages'::regclass
      and p.polname = 'coaches read own request messages'
      and p.polcmd = 'r' and p.polpermissive
      and p.polroles = array['authenticated'::regrole::oid]
      and p.polqual is not null and p.polwithcheck is null
      and md5(pg_catalog.pg_get_expr(p.polqual, p.polrelid, false))
        = '157e33b1efcf03e7f1a7f00cca18341c'
  ) then
    raise exception 'RESTORE_ABORTED: request_messages policy verification failed';
  end if;
end;
$$;

commit;
