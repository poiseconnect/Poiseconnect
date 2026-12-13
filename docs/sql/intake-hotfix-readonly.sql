select
  to_regclass('public.anfragen') as requests_table,
  to_regclass('public.anfrage_health_data_consents') as consents_table;

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'anfragen' and column_name in
      ('id', 'created_at', 'status', 'match_state', 'booking_token',
       'assigned_therapist_id', 'draft_last_activity_at', 'draft_current_step'))
    or
    (table_name = 'anfrage_health_data_consents' and column_name in
      ('id', 'request_id', 'token_hash', 'text_version', 'granted_at', 'revoked_at'))
  )
order by table_name, ordinal_position;

select
  has_table_privilege('service_role', 'public.anfragen', 'SELECT') as requests_select,
  has_table_privilege('service_role', 'public.anfragen', 'INSERT') as requests_insert,
  has_table_privilege('service_role', 'public.anfragen', 'UPDATE') as requests_update,
  has_table_privilege('service_role', 'public.anfrage_health_data_consents', 'SELECT') as consents_select,
  has_table_privilege('service_role', 'public.anfrage_health_data_consents', 'INSERT') as consents_insert,
  has_table_privilege('service_role', 'public.anfrage_health_data_consents', 'UPDATE') as consents_update;

with days as (
  select generate_series(
    date '2026-12-01',
    (now() at time zone 'Europe/Vienna')::date,
    interval '1 day'
  )::date as day
), daily as (
  select
    (created_at at time zone 'Europe/Vienna')::date as day,
    count(*) as total,
    count(*) filter (where status = 'draft' or match_state = 'draft') as current_drafts,
    count(*) filter (
      where status is not null and status <> 'draft'
        and match_state is distinct from 'draft'
    ) as current_non_drafts,
    count(*) filter (
      where status is null and match_state is distinct from 'draft'
    ) as unknown_status
  from public.anfragen
  where created_at >= timestamptz '2026-12-01 00:00:00+01'
  group by 1
)
select days.day,
  coalesce(daily.total, 0) as created_rows,
  coalesce(daily.current_drafts, 0) as current_drafts,
  coalesce(daily.current_non_drafts, 0) as current_non_drafts,
  coalesce(daily.unknown_status, 0) as unknown_status
from days left join daily using (day)
order by days.day;

select
  (a.created_at at time zone 'Europe/Vienna')::date as created_day,
  a.draft_current_step,
  count(*) as remaining_drafts,
  count(*) filter (where nullif(btrim(a.email), '') is not null) as with_email,
  count(*) filter (where nullif(btrim(a.booking_token::text), '') is not null) as with_booking_token,
  count(*) filter (where a.assigned_therapist_id is not null) as with_coach,
  max(a.draft_last_activity_at) as last_draft_activity
from public.anfragen a
where (a.status = 'draft' or a.match_state = 'draft')
  and (
    a.created_at >= timestamptz '2026-12-08 21:40:28+00'
    or a.draft_last_activity_at >= timestamptz '2026-12-08 21:40:28+00'
  )
group by 1, 2
order by 1, 2;

select
  (granted_at at time zone 'Europe/Vienna')::date as day,
  text_version,
  count(*) as evidence_rows,
  count(*) filter (where request_id is null) as unlinked,
  count(*) filter (where revoked_at is not null) as revoked
from public.anfrage_health_data_consents
where granted_at >= timestamptz '2026-12-01 00:00:00+01'
group by 1, 2
order by 1, 2;

select a.status, a.match_state, count(*) as requests
from public.anfragen a
where a.created_at >= timestamptz '2026-12-01 00:00:00+01'
group by a.status, a.match_state
order by requests desc;

select
  count(*) filter (where status = 'draft' and match_state is distinct from 'draft') as draft_status_mismatch,
  count(*) filter (where status is distinct from 'draft' and match_state = 'draft') as non_draft_status_mismatch
from public.anfragen
where created_at >= timestamptz '2026-12-01 00:00:00+01';

select
  max(created_at) as last_row_created_at,
  max(created_at) filter (
    where status is not null and status <> 'draft'
      and match_state is distinct from 'draft'
  ) as last_created_row_currently_non_draft
from public.anfragen;

select max(granted_at) as last_saved_privacy_notice_evidence
from public.anfrage_health_data_consents
where request_id is not null and text_version like 'privacy-notice:%';

select windows.days,
  count(a.id) as created_rows,
  count(a.id) filter (where a.status = 'draft' or a.match_state = 'draft') as current_drafts,
  count(a.id) filter (
    where a.status is not null and a.status <> 'draft'
      and a.match_state is distinct from 'draft'
  ) as current_non_drafts
from (values (7), (14), (30)) as windows(days)
left join public.anfragen a on a.created_at >= now() - windows.days * interval '1 day'
group by windows.days
order by windows.days;