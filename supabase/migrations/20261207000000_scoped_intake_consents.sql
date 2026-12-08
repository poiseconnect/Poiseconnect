begin;

do $$
declare
  column_type text;
begin
  if to_regclass('public.anfragen') is null
    or to_regclass('public.anfrage_health_data_consents') is null then
    raise exception 'Required intake or consent table is missing';
  end if;
  if to_regprocedure('public.privacy_save_intake(uuid,text,uuid,jsonb,boolean)') is null
    or to_regprocedure('public.privacy_authorize_recipient(uuid,text,text,uuid,bigint,text)') is null then
    raise exception 'Privacy phase-1 RPCs must be installed before scoped-consent migration';
  end if;
  select data_type into column_type
  from information_schema.columns
  where table_schema='public' and table_name='anfragen' and column_name='id';
  if column_type is distinct from 'uuid' then
    raise exception 'public.anfragen.id must be uuid';
  end if;
  select data_type into column_type
  from information_schema.columns
  where table_schema='public' and table_name='anfrage_health_data_consents' and column_name='consent_scope';
  if column_type is not null then
    raise exception 'consent_scope already exists; inspect current schema before applying';
  end if;
end;
$$;

alter table public.anfrage_health_data_consents
  add column consent_scope text not null default 'legacy_combined';
alter table public.anfrage_health_data_consents
  add constraint anfrage_health_data_consents_scope_check
  check (consent_scope in ('legacy_combined','topics','situation'));

do $$
declare
  themes_data_type text;
  themes_udt_name text;
begin
  select data_type, udt_name into themes_data_type, themes_udt_name
  from information_schema.columns
  where table_schema='public' and table_name='anfragen' and column_name='themen';
  if themes_data_type is null then
    alter table public.anfragen
      add column themen text[] not null default array[]::text[];
  elsif themes_data_type <> 'ARRAY' or themes_udt_name <> '_text' then
    raise exception 'public.anfragen.themen must be text[] when present';
  end if;
end;
$$;

create table public.anfrage_document_acceptances (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.anfragen(id) on delete cascade,
  document_type text not null check (document_type in ('agb','privacy_notice')),
  text_version text not null check (length(trim(text_version)) > 0),
  accepted_at timestamptz not null default now(),
  unique (request_id, document_type, text_version)
);
create index anfrage_document_acceptances_request_idx
  on public.anfrage_document_acceptances(request_id, accepted_at desc);
alter table public.anfrage_document_acceptances enable row level security;
revoke all on table public.anfrage_document_acceptances from public, anon, authenticated;
grant select, insert on table public.anfrage_document_acceptances to service_role;
create policy anfrage_document_acceptances_service_role_all
  on public.anfrage_document_acceptances for all to service_role
  using (true) with check (true);

create function public.privacy_topic_consent_allows(
  p_request public.anfragen, p_coach_id uuid default null
)
returns boolean language sql stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.anfrage_health_data_consents c
    where c.request_id = p_request.id and c.consent_scope = 'topics'
      and c.revoked_at is null and c.superseded_at is null
      and c.text_version = '2026-12-07-topics-v1'
      and (p_coach_id is null or (
        p_request.assigned_therapist_id = p_coach_id
        and exists (
          select 1 from public.request_health_authorizations h
          join public.request_care_assignments e on e.id = h.care_episode_id
          where h.consent_id = c.id and h.request_id = p_request.id
            and h.coach_id = p_coach_id and h.purpose = 'intake'
            and h.notice_version = '2026-10-28-recipient-v1'
            and h.care_episode_id = p_request.care_episode_id
            and e.request_id = p_request.id and e.coach_id = p_coach_id
            and e.ended_at is null
        )
      ))
  );
$$;

create or replace function public.privacy_consent_allows(
  p_request public.anfragen, p_coach_id uuid default null
)
returns boolean language sql stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.anfrage_health_data_consents c
    where c.request_id = p_request.id and c.consent_scope = 'situation'
      and c.revoked_at is null and c.superseded_at is null
      and c.text_version = '2026-12-07-situation-v1'
      and (p_coach_id is null or (
        p_request.assigned_therapist_id = p_coach_id
        and exists (
          select 1 from public.request_health_authorizations h
          join public.request_care_assignments e on e.id = h.care_episode_id
          where h.consent_id = c.id and h.request_id = p_request.id
            and h.coach_id = p_coach_id and h.purpose = 'intake'
            and h.notice_version = '2026-10-28-recipient-v1'
            and h.care_episode_id = p_request.care_episode_id
            and e.request_id = p_request.id and e.coach_id = p_coach_id
            and e.ended_at is null
        )
      ))
  );
$$;

create or replace function public.privacy_read_request_health(p_request_ids uuid[], p_actor_id uuid)
returns jsonb language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  actor public.team_members;
  request public.anfragen;
  personal_allowed boolean;
  topics_allowed boolean;
  result jsonb := '[]'::jsonb;
begin
  select * into actor from public.team_members
    where id = p_actor_id and active = true and role in ('admin','therapist') for share;
  if not found then raise exception 'NO_ACCESS'; end if;
  for request in select * from public.anfragen
    where id = any(p_request_ids) order by id for share
  loop
    if actor.role = 'admin' or request.assigned_therapist_id = actor.id then
      personal_allowed := public.privacy_consent_allows(request,
        case when actor.role = 'therapist' then actor.id else null end);
      topics_allowed := public.privacy_topic_consent_allows(request,
        case when actor.role = 'therapist' then actor.id else null end);
      result := result || jsonb_build_array(
        jsonb_build_object('id', request.id,
          '__healthAllowed', personal_allowed,
          '__topicsAllowed', topics_allowed)
        || case when personal_allowed then
          (public.privacy_health_payload(request) - 'themen')
          else '{}'::jsonb end
        || case when topics_allowed then jsonb_build_object('themen', request.themen)
          else '{}'::jsonb end);
    end if;
  end loop;
  return result;
end;
$$;

create or replace function public.privacy_read_public_health(
  p_request_id uuid, p_booking_token text, p_consent_hash text
)
returns jsonb language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  request public.anfragen;
  consent public.anfrage_health_data_consents;
begin
  select * into request from public.anfragen
    where id = p_request_id and booking_token::text = p_booking_token for share;
  if not found then return null; end if;
  select * into consent from public.anfrage_health_data_consents
    where request_id = request.id and token_hash = p_consent_hash
      and revoked_at is null and superseded_at is null;
  if not found then return null; end if;
  if consent.consent_scope = 'topics'
    and consent.text_version = '2026-12-07-topics-v1' then
    return jsonb_build_object('themen', request.themen);
  end if;
  if consent.consent_scope = 'situation'
    and consent.text_version = '2026-12-07-situation-v1' then
    return public.privacy_health_payload(request) - 'themen';
  end if;
  return null;
end;
$$;

create function public.privacy_grant_scoped_intake_consent(
  p_request_id uuid, p_booking_token text, p_token_hash text, p_scope text
)
returns uuid language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  request public.anfragen;
  consent_id uuid;
  version text;
begin
  if p_scope = 'topics' then version := '2026-12-07-topics-v1';
  elsif p_scope = 'situation' then version := '2026-12-07-situation-v1';
  else raise exception 'INVALID_CONSENT_SCOPE'; end if;
  if p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_CONSENT_TOKEN'; end if;
  if p_request_id is not null then
    select * into request from public.anfragen
      where id = p_request_id and booking_token::text = p_booking_token for update;
    if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
    update public.anfrage_health_data_consents set superseded_at = now()
      where request_id = request.id and consent_scope = p_scope
        and superseded_at is null;
  end if;
  insert into public.anfrage_health_data_consents
    (request_id, token_hash, text_version, coach_id, consent_scope)
  values (p_request_id, p_token_hash, version, null, p_scope)
  returning id into consent_id;
  return consent_id;
end;
$$;

create or replace function public.privacy_authorize_recipient(
  p_request_id uuid, p_booking_token text, p_consent_hash text,
  p_coach_id uuid, p_expected_version bigint, p_notice_version text
)
returns boolean language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  request public.anfragen;
  consent public.anfrage_health_data_consents;
  episode_id uuid;
  selection_change boolean;
begin
  if p_notice_version is distinct from '2026-10-28-recipient-v1' then
    raise exception 'INVALID_RECIPIENT_NOTICE';
  end if;
  if not exists (select 1 from public.team_members where id = p_coach_id
    and active = true and role = 'therapist') then raise exception 'INVALID_COACH'; end if;
  if p_request_id is not null then
    select * into request from public.anfragen where id = p_request_id
      and booking_token::text = p_booking_token for update;
    if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
    if p_expected_version is null or request.care_version <> p_expected_version then
      raise exception 'CARE_VERSION_CONFLICT';
    end if;
  end if;
  select * into consent from public.anfrage_health_data_consents
    where token_hash = p_consent_hash for update;
  if not found or consent.request_id is distinct from p_request_id
    or consent.revoked_at is not null or consent.superseded_at is not null
    or not ((consent.consent_scope = 'topics' and consent.text_version = '2026-12-07-topics-v1')
      or (consent.consent_scope = 'situation' and consent.text_version = '2026-12-07-situation-v1')) then
    raise exception 'HEALTH_DATA_CONSENT_REQUIRED';
  end if;
  if p_request_id is not null then
    selection_change := request.assigned_therapist_id is distinct from p_coach_id;
    if selection_change and request.status = 'draft' then
      if not exists (select 1 from public.team_members where id = p_coach_id
        and active = true and available_for_intake = true and role = 'therapist')
      then raise exception 'COACH_NOT_APPROVED'; end if;
      perform public.privacy_check_transfer_conflicts(request);
    elsif request.assigned_therapist_id is null then
      if request.admin_coach_selection_version is distinct from request.care_version
        or not coalesce(to_jsonb(request.admin_therapeuten) @> jsonb_build_array(p_coach_id::text), false)
      then raise exception 'COACH_NOT_APPROVED'; end if;
      perform public.privacy_check_transfer_conflicts(request);
    elsif request.assigned_therapist_id <> p_coach_id then
      raise exception 'INTAKE_RECIPIENT_CHANGE_REQUIRES_APPROVAL';
    end if;
    episode_id := case when selection_change then null else request.care_episode_id end;
    if episode_id is null then
      update public.request_care_assignments set ended_at = now()
        where request_id = request.id and ended_at is null;
      insert into public.request_care_assignments(request_id, coach_id)
        values(request.id, p_coach_id) returning id into episode_id;
      perform set_config('privacy.transfer_request', request.id::text, true);
      update public.anfragen set assigned_therapist_id = p_coach_id,
        care_episode_id = episode_id,
        care_version = care_version + case when selection_change then 1 else 0 end
        where id = request.id;
      perform set_config('privacy.transfer_request', '', true);
    end if;
  end if;
  insert into public.request_health_authorizations
    (consent_id, request_id, care_episode_id, coach_id, purpose, notice_version)
    values(consent.id, p_request_id, episode_id, p_coach_id, 'intake', p_notice_version);
  return true;
end;
$$;

create or replace function public.privacy_save_intake(
  p_request_id uuid, p_booking_token text, p_consent_id uuid,
  p_payload jsonb, p_draft boolean default false
)
returns jsonb language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  request public.anfragen;
  situation_consent public.anfrage_health_data_consents;
  topic_consent public.anfrage_health_data_consents;
  target_id uuid := coalesce(p_request_id, gen_random_uuid());
  payload jsonb := p_payload;
  topic_consent_id uuid;
  agb_version text;
  notice_version text;
  topic_values jsonb;
  has_situation_data boolean;
  assigned_coach uuid;
  allowed text[] := array['vorname','nachname','email','telefon','strasse_hausnr',
    'plz_ort','geburtsdatum','beschaeftigungsgrad','coaching_typ','wunschtherapeut',
    'assigned_therapist_id','structured_time_preference','draft_recovery_consent',
    'draft_recovery_consent_at','draft_recovery_consent_version','draft_last_activity_at',
    'draft_current_step','status','match_state','admin_therapeuten'];
  columns_sql text;
  values_sql text;
  set_sql text;
begin
  topic_consent_id := nullif(payload->>'__topic_consent_id','')::uuid;
  agb_version := payload->>'__agb_version';
  notice_version := payload->>'__privacy_notice_version';
  payload := payload - array['__topic_consent_id','__agb_version','__privacy_notice_version'];
  if not p_draft then
    allowed := allowed || array['themen','anliegen','leidensdruck','verlauf','diagnose','ziel',
      'check_suizid','terminwunsch_text','bevorzugte_zeit','check_datenschutz','check_online_setting'];
  end if;
  if jsonb_typeof(payload) is distinct from 'object' or exists (
    select 1 from jsonb_object_keys(payload) k where not k = any(allowed)
  ) then raise exception 'INVALID_INTAKE_PAYLOAD'; end if;
  if p_request_id is not null then
    select * into request from public.anfragen where id = p_request_id
      and booking_token::text = p_booking_token for update;
    if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
    if p_draft and request.status <> 'draft' then
      raise exception 'REQUEST_ALREADY_FINALIZED';
    end if;
    if request.assigned_therapist_id is distinct from (payload->>'assigned_therapist_id')::uuid then
      raise exception 'INTAKE_RECIPIENT_CHANGE_REQUIRES_APPROVAL';
    end if;
    if not p_draft and request.status not in
      ('draft','admin_weiterleiten','admin_vorschlaege_gesendet') then
      payload := payload - array['status','match_state','admin_therapeuten','bevorzugte_zeit'];
    end if;
    if request.status <> 'draft' then
      payload := payload - array['wunschtherapeut','admin_therapeuten','bevorzugte_zeit'];
    end if;
  end if;
  assigned_coach := nullif(payload->>'assigned_therapist_id','')::uuid;
  if assigned_coach is null or not exists (select 1 from public.team_members
    where id = assigned_coach and active = true and role = 'therapist') then
    raise exception 'INVALID_COACH';
  end if;
  topic_values := payload->'themen';
  if p_draft and topic_values is not null then raise exception 'DRAFT_HEALTH_DATA_FORBIDDEN'; end if;
  if topic_values is not null and jsonb_typeof(topic_values) is distinct from 'array' then
    raise exception 'INVALID_TOPIC_PAYLOAD';
  end if;
  if p_draft and exists (select 1 from jsonb_object_keys(payload) k where
    k = any(array['anliegen','leidensdruck','verlauf','diagnose','ziel','check_suizid','terminwunsch_text'])) then
    raise exception 'DRAFT_HEALTH_DATA_FORBIDDEN';
  end if;
  has_situation_data := not p_draft and exists (
    select 1 from jsonb_each(payload) e
    where e.key = any(array['anliegen','leidensdruck','verlauf','diagnose','ziel','check_suizid','terminwunsch_text'])
      and e.value is not null and e.value <> 'null'::jsonb and e.value <> '""'::jsonb
  );
  if p_consent_id is not null then
    select * into situation_consent from public.anfrage_health_data_consents
      where id = p_consent_id for update;
    if not found or situation_consent.consent_scope <> 'situation'
      or situation_consent.text_version <> '2026-12-07-situation-v1'
      or situation_consent.revoked_at is not null or situation_consent.superseded_at is not null
      or (p_request_id is null and situation_consent.request_id is not null)
      or (p_request_id is not null and situation_consent.request_id is distinct from p_request_id) then
      raise exception 'SITUATION_CONSENT_REQUIRED';
    end if;
  elsif has_situation_data then
    raise exception 'SITUATION_CONSENT_REQUIRED';
  end if;
  if topic_consent_id is not null then
    select * into topic_consent from public.anfrage_health_data_consents
      where id = topic_consent_id for update;
    if not found or topic_consent.consent_scope <> 'topics'
      or topic_consent.text_version <> '2026-12-07-topics-v1'
      or topic_consent.revoked_at is not null or topic_consent.superseded_at is not null
      or (p_request_id is null and topic_consent.request_id is not null)
      or (p_request_id is not null and topic_consent.request_id is distinct from p_request_id) then
      raise exception 'TOPIC_CONSENT_REQUIRED';
    end if;
  elsif topic_values is not null and jsonb_array_length(topic_values) > 0 then
    raise exception 'TOPIC_CONSENT_REQUIRED';
  end if;
  if not p_draft then
    if agb_version is distinct from '2026-12-07-v1'
      or notice_version is distinct from '2026-12-07-v1' then
      raise exception 'DOCUMENT_ACCEPTANCE_REQUIRED';
    end if;
    payload := payload || jsonb_build_object(
      '__agb_version', agb_version,
      '__privacy_notice_version', notice_version
    );
  end if;
  if has_situation_data and not exists (
    select 1 from public.request_health_authorizations h
    where h.consent_id = situation_consent.id and h.coach_id = assigned_coach
      and h.purpose = 'intake' and h.notice_version = '2026-10-28-recipient-v1'
      and (h.request_id is null and p_request_id is null or
        (h.request_id = request.id and h.care_episode_id = request.care_episode_id))
  ) then raise exception 'RECIPIENT_CONSENT_REQUIRED'; end if;
  if topic_values is not null and jsonb_array_length(topic_values) > 0 and not exists (
    select 1 from public.request_health_authorizations h
    where h.consent_id = topic_consent.id and h.coach_id = assigned_coach
      and h.purpose = 'intake' and h.notice_version = '2026-10-28-recipient-v1'
      and (h.request_id is null and p_request_id is null or
        (h.request_id = request.id and h.care_episode_id = request.care_episode_id))
  ) then raise exception 'RECIPIENT_CONSENT_REQUIRED'; end if;
  payload := payload - array['__topic_consent_id','__agb_version','__privacy_notice_version'];
  if p_request_id is null then
    payload := payload || jsonb_build_object('id', target_id, 'booking_token', gen_random_uuid());
  end if;
  select string_agg(format('%I', k), ','),
    string_agg(format('incoming.%I', k), ','),
    string_agg(format('%I = incoming.%I', k, k), ',')
  into columns_sql, values_sql, set_sql from jsonb_object_keys(payload) k
  ;
  if p_request_id is null then
    execute format('insert into public.anfragen (%s) select %s from
      jsonb_populate_record(null::public.anfragen, $1) incoming', columns_sql, values_sql)
      using payload;
  else
    execute format('update public.anfragen set %s from
      jsonb_populate_record(null::public.anfragen, $1) incoming where anfragen.id = $2', set_sql)
      using payload, target_id;
  end if;
  if not p_draft then
    insert into public.anfrage_document_acceptances(request_id, document_type, text_version)
      values(target_id, 'agb', agb_version), (target_id, 'privacy_notice', notice_version)
      on conflict (request_id, document_type, text_version) do nothing;
  end if;
  if p_request_id is null then
    if situation_consent.id is not null then
      update public.anfrage_health_data_consents set request_id = target_id where id = situation_consent.id;
      update public.request_health_authorizations set request_id = target_id,
        care_episode_id = (select care_episode_id from public.anfragen where id = target_id)
        where consent_id = situation_consent.id and request_id is null and coach_id = assigned_coach;
    end if;
    if topic_consent.id is not null then
      update public.anfrage_health_data_consents set request_id = target_id where id = topic_consent.id;
      update public.request_health_authorizations set request_id = target_id,
        care_episode_id = (select care_episode_id from public.anfragen where id = target_id)
        where consent_id = topic_consent.id and request_id is null and coach_id = assigned_coach;
    end if;
  end if;
  select * into request from public.anfragen where id = target_id;
  return jsonb_build_object('id', request.id, 'booking_token', request.booking_token,
    'assigned_therapist_id', request.assigned_therapist_id, 'care_version', request.care_version);
end;
$$;

revoke all on function public.privacy_topic_consent_allows(public.anfragen,uuid) from public, anon, authenticated;
revoke all on function public.privacy_grant_intake_consent(uuid,text,text) from public, anon, authenticated, service_role;
revoke all on function public.privacy_read_public_health(uuid,text,text) from public, anon, authenticated, service_role;
revoke all on function public.privacy_save_intake(uuid,text,uuid,jsonb,boolean) from public, anon, authenticated, service_role;
revoke all on function public.privacy_grant_scoped_intake_consent(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.privacy_grant_scoped_intake_consent(uuid,text,text,text),
  public.privacy_read_public_health(uuid,text,text),
  public.privacy_save_intake(uuid,text,uuid,jsonb,boolean),
  public.privacy_topic_consent_allows(public.anfragen,uuid)
to service_role;

commit;