-- Synthetic scoped-consent acceptance assertions.
-- Run only after the P0 fixture and access migrations in the disposable runner.
begin;
set local role service_role;

do $$
declare
  draft jsonb;
  saved jsonb;
  topic_consent_id uuid;
  situation_consent_id uuid;
  request_id uuid;
  booking_token text;
  care_version bigint;
  topic_hash text := repeat(md5('synthetic-topic-scope'), 2);
  situation_hash text := repeat(md5('synthetic-situation-scope'), 2);
  projection jsonb;
begin
  perform privacy_test.check_that(
    (select consent_scope = 'legacy_combined'
      from public.anfrage_health_data_consents c
      where c.request_id = privacy_test.id(10)
      order by c.granted_at desc limit 1),
    'legacy combined consent is not upgraded or backfilled into a new scope');
  perform privacy_test.check_that(
    not public.privacy_consent_allows(
      (select a from public.anfragen a where id = privacy_test.id(10)),
      privacy_test.id(1)),
    'legacy combined consent cannot authorize the new personal-situation scope');

  draft := public.privacy_save_intake(null, null, null,
    jsonb_build_object(
      'assigned_therapist_id', privacy_test.id(1),
      'wunschtherapeut', 'Synthetic Coach 1',
      'vorname', 'Synthetic',
      'email', 'synthetic@example.invalid',
      'coaching_typ', 'einzel',
      'status', 'draft',
      'match_state', 'draft'
    ), true);
  request_id := (draft->>'id')::uuid;
  booking_token := draft->>'booking_token';
  care_version := (draft->>'care_version')::bigint;

  topic_consent_id := public.privacy_grant_scoped_intake_consent(
    request_id, booking_token, topic_hash, 'topics');
  situation_consent_id := public.privacy_grant_scoped_intake_consent(
    request_id, booking_token, situation_hash, 'situation');
  perform public.privacy_authorize_recipient(request_id, booking_token,
    topic_hash, privacy_test.id(1), care_version, '2026-10-28-recipient-v1');
  perform public.privacy_authorize_recipient(request_id, booking_token,
    situation_hash, privacy_test.id(1), care_version, '2026-10-28-recipient-v1');

  saved := public.privacy_save_intake(request_id, booking_token,
    situation_consent_id,
    jsonb_build_object(
      'assigned_therapist_id', privacy_test.id(1),
      'wunschtherapeut', 'Synthetic Coach 1',
      'vorname', 'Synthetic',
      'email', 'synthetic@example.invalid',
      'coaching_typ', 'einzel',
      'status', 'neu',
      'match_state', 'pending',
      'check_datenschutz', true,
      'themen', jsonb_build_array('stress'),
      'anliegen', 'SYNTHETIC_PERSONAL_SITUATION',
      '__topic_consent_id', topic_consent_id,
      '__agb_version', '2026-12-07-v1',
      '__privacy_notice_version', '2026-12-07-v1'
    ), false);

  perform privacy_test.check_that((saved->>'id')::uuid = request_id,
    'final request uses the existing draft identity');
  perform privacy_test.check_that(
    (select themen = array['stress']::text[] and anliegen = 'SYNTHETIC_PERSONAL_SITUATION'
      from public.anfragen where id = request_id),
    'topic array and personal narrative persist in separate columns');
  perform privacy_test.check_that(
    (select count(*) = 2 from public.anfrage_document_acceptances
      where anfrage_document_acceptances.request_id = (saved->>'id')::uuid),
    'AGB and privacy notice versions are stored separately');

  projection := public.privacy_read_request_health(array[request_id], privacy_test.id(1));
  perform privacy_test.check_that(
    projection->0->>'__topicsAllowed' = 'true'
      and jsonb_array_length(projection->0->'themen') = 1,
    'topic consent exposes only the selected themes');
  perform privacy_test.check_that(
    projection->0->>'__healthAllowed' = 'true'
      and projection->0->>'anliegen' = 'SYNTHETIC_PERSONAL_SITUATION',
    'situation consent exposes personal fields independently');

  perform public.privacy_revoke_intake_consent(request_id, booking_token, topic_hash);
  projection := public.privacy_read_request_health(array[request_id], privacy_test.id(1));
  perform privacy_test.check_that(
    projection->0->>'__topicsAllowed' = 'false'
      and projection->0->>'__healthAllowed' = 'true'
      and not (projection->0 ? 'themen'),
    'revoking topic consent does not revoke situation consent or expose topics');

  perform public.privacy_revoke_intake_consent(request_id, booking_token, situation_hash);
  projection := public.privacy_read_request_health(array[request_id], privacy_test.id(1));
  perform privacy_test.check_that(
    projection->0->>'__topicsAllowed' = 'false'
      and projection->0->>'__healthAllowed' = 'false'
      and not (projection->0 ? 'anliegen'),
    'revoking situation consent independently removes personal fields');

  draft := public.privacy_save_intake(null, null, null,
    jsonb_build_object(
      'assigned_therapist_id', privacy_test.id(2),
      'wunschtherapeut', 'Synthetic Coach 2',
      'vorname', 'Synthetic',
      'email', 'direct@example.invalid',
      'coaching_typ', 'einzel',
      'status', 'draft',
      'match_state', 'draft'
    ), true);
  request_id := (draft->>'id')::uuid;
  booking_token := draft->>'booking_token';
  saved := public.privacy_save_intake(request_id, booking_token, null,
    jsonb_build_object(
      'assigned_therapist_id', privacy_test.id(2),
      'wunschtherapeut', 'Synthetic Coach 2',
      'vorname', 'Synthetic',
      'email', 'direct@example.invalid',
      'coaching_typ', 'einzel',
      'status', 'neu',
      'match_state', 'pending',
      'check_datenschutz', true,
      'themen', jsonb_build_array(),
      '__agb_version', '2026-12-07-v1',
      '__privacy_notice_version', '2026-12-07-v1'
    ), false);
  perform privacy_test.check_that((saved->>'id')::uuid = request_id,
    'direct selection submits without optional health scopes or themes');

  perform privacy_test.rejects(
    format('select public.privacy_save_intake(%L,%L,null,%L::jsonb,false)',
      request_id, booking_token,
      jsonb_build_object(
        'assigned_therapist_id', privacy_test.id(2),
        'wunschtherapeut', 'Synthetic Coach 2',
        'status', 'neu', 'match_state', 'pending',
        'themen', jsonb_build_array('stress'),
        '__agb_version', '2026-12-07-v1',
        '__privacy_notice_version', '2026-12-07-v1'
      )::text),
    'P0001', 'TOPIC_CONSENT_REQUIRED');
  perform privacy_test.rejects(
    format('select public.privacy_save_intake(%L,%L,null,%L::jsonb,false)',
      request_id, booking_token,
      jsonb_build_object(
        'assigned_therapist_id', privacy_test.id(2),
        'wunschtherapeut', 'Synthetic Coach 2',
        'status', 'neu', 'match_state', 'pending',
        'anliegen', 'SYNTHETIC_UNCONSENTED',
        '__agb_version', '2026-12-07-v1',
        '__privacy_notice_version', '2026-12-07-v1'
      )::text),
    'P0001', 'SITUATION_CONSENT_REQUIRED');
  perform privacy_test.rejects(
    format('select public.privacy_save_intake(%L,%L,null,%L::jsonb,false)',
      request_id, booking_token,
      jsonb_build_object(
        'assigned_therapist_id', privacy_test.id(2),
        'wunschtherapeut', 'Synthetic Coach 2',
        'status', 'neu', 'match_state', 'pending',
        'check_datenschutz', true,
        '__agb_version', 'old-version',
        '__privacy_notice_version', '2026-12-07-v1'
      )::text),
    'P0001', 'DOCUMENT_ACCEPTANCE_REQUIRED');
end;
$$;

rollback;
