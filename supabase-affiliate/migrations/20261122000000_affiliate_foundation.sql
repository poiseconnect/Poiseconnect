-- Affiliate-Foundation für das SEPARATE Supabase-Projekt (Affiliate-System).
-- NIEMALS gegen die bestehende Poise-Connect-Datenbank ausführen.
-- Ausführung nur manuell durch den Betreiber nach ausdrücklicher Freigabe.
--
-- Sicherheitsmuster (vgl. docs/generated/database-security.md):
-- * RLS auf allen Tabellen aktiv.
-- * Vollständiger Rechteentzug für public/anon/authenticated.
-- * Explizite service_role-Grants und FOR-ALL-Policies (kein Verlass auf
--   BYPASSRLS).
-- * Funktionen mit "set search_path = public, pg_temp" und explizitem
--   EXECUTE-Entzug für public/anon/authenticated (Default-Privileges-Falle).
-- * Keine Klartext-PII von Käufer:innen: E-Mails nur als HMAC-SHA256-Hash.

begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- ---------------------------------------------------------------------------
-- Hilfsfunktion: updated_at-Pflege
-- ---------------------------------------------------------------------------

create or replace function affiliate_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function affiliate_touch_updated_at()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Partner und Provisionssätze
-- ---------------------------------------------------------------------------

create table affiliate_partners (
  id uuid primary key default gen_random_uuid(),
  partner_type text not null
    check (partner_type in ('coach', 'influencer', 'company')),
  status text not null default 'active'
    check (status in ('active', 'inactive')),
  display_name text not null check (length(trim(display_name)) > 0),
  contact_email text,
  -- Opaque Referenz auf team_members.id im Poise-Connect-Projekt.
  -- Kein Foreign Key möglich (getrennte Datenbank); Integrität per Konvention.
  poise_team_member_id uuid,
  -- auth.users-Referenz DIESES Projekts, nur für externe Portal-Logins.
  auth_user_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index affiliate_partners_team_member_unique_idx
  on affiliate_partners (poise_team_member_id)
  where poise_team_member_id is not null;

create unique index affiliate_partners_auth_user_unique_idx
  on affiliate_partners (auth_user_id)
  where auth_user_id is not null;

create trigger affiliate_partners_touch_updated_at
  before update on affiliate_partners
  for each row execute function affiliate_touch_updated_at();

-- Historisierte Provisionssätze: nie rückwirkend umschreiben, Auflösung je
-- Bestelldatum (Europe/Vienna) über den jüngsten Satz mit valid_from <= Datum.
create table partner_commission_rate_periods (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references affiliate_partners (id)
    on delete restrict,
  rate_percent numeric(5, 2) not null
    check (rate_percent >= 0 and rate_percent <= 100),
  valid_from date not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (partner_id, valid_from)
);

-- ---------------------------------------------------------------------------
-- Privatkund:innen (Modell B) – nur Hash-Identitäten, kein Klartext
-- ---------------------------------------------------------------------------

create table referral_customers (
  id uuid primary key default gen_random_uuid(),
  email_hash text not null check (email_hash ~ '^[a-f0-9]{64}$'),
  portal_token_hash text check (portal_token_hash ~ '^[a-f0-9]{64}$'),
  first_order_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index referral_customers_email_hash_key
  on referral_customers (email_hash);

create unique index referral_customers_portal_token_hash_key
  on referral_customers (portal_token_hash)
  where portal_token_hash is not null;

create trigger referral_customers_touch_updated_at
  before update on referral_customers
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Empfehlungslinks
-- ---------------------------------------------------------------------------

create table referral_links (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[a-z0-9][a-z0-9-]{3,63}$'),
  program text not null check (program in ('affiliate', 'referral')),
  partner_id uuid references affiliate_partners (id) on delete restrict,
  referral_customer_id uuid references referral_customers (id)
    on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Genau ein Eigentümer, passend zum Programm.
  check (
    (program = 'affiliate'
      and partner_id is not null
      and referral_customer_id is null)
    or
    (program = 'referral'
      and referral_customer_id is not null
      and partner_id is null)
  )
);

create unique index referral_links_code_key on referral_links (code);

create trigger referral_links_touch_updated_at
  before update on referral_links
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Klick-Ereignisse (datensparsam: keine IP, kein User-Agent im Klartext)
-- ---------------------------------------------------------------------------

create table click_events (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references referral_links (id) on delete restrict,
  clicked_at timestamptz not null default now(),
  referrer_category text
    check (referrer_category is null or referrer_category in
      ('direct', 'social', 'search', 'website', 'other'))
);

create index click_events_link_clicked_idx
  on click_events (link_id, clicked_at);

-- ---------------------------------------------------------------------------
-- Shopify-Webhook-Ereignisse (Idempotenzanker)
-- ---------------------------------------------------------------------------

create table shopify_webhook_events (
  id uuid primary key default gen_random_uuid(),
  -- X-Shopify-Webhook-Id: eindeutig pro Zustellung → Dedup-Anker.
  webhook_id text not null,
  -- X-Shopify-Event-Id: identisch über Wiederholungen derselben Aktion.
  event_id text,
  topic text not null,
  shop_domain text not null,
  api_version text,
  triggered_at timestamptz,
  -- Redigiertes Payload (Whitelist, E-Mail nur als Hash) – kein Roh-Payload.
  payload jsonb not null,
  status text not null default 'received'
    check (status in ('received', 'processed', 'skipped', 'error')),
  error_code text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create unique index shopify_webhook_events_webhook_id_key
  on shopify_webhook_events (webhook_id);

create index shopify_webhook_events_status_idx
  on shopify_webhook_events (status, received_at);

create index shopify_webhook_events_event_id_idx
  on shopify_webhook_events (event_id)
  where event_id is not null;

-- ---------------------------------------------------------------------------
-- Bestellzustand (monotone Zustandsmaschine, webhook-reihenfolgeunabhängig)
-- ---------------------------------------------------------------------------

create table shopify_orders (
  id uuid primary key default gen_random_uuid(),
  shopify_order_id text not null,
  shop_domain text not null,
  order_number text,
  currency text,
  total_amount numeric(12, 2),
  financial_status text,
  cancelled_at timestamptz,
  paid_at timestamptz,
  buyer_email_hash text check (buyer_email_hash ~ '^[a-f0-9]{64}$'),
  ref_code text,
  discount_codes jsonb not null default '[]'::jsonb,
  -- Verarbeitete Refund-IDs (Dedup) und kumulierter Refund-Betrag.
  refund_ids jsonb not null default '[]'::jsonb,
  refunded_amount numeric(12, 2) not null default 0,
  last_shopify_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index shopify_orders_order_id_key
  on shopify_orders (shopify_order_id);

create trigger shopify_orders_touch_updated_at
  before update on shopify_orders
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Bestellzuordnung (genau eine je Bestellung, programmübergreifend →
-- verhindert doppelte Vergütung durch beide Programme)
-- ---------------------------------------------------------------------------

create table order_attributions (
  id uuid primary key default gen_random_uuid(),
  shopify_order_id text not null,
  order_row_id uuid not null references shopify_orders (id)
    on delete restrict,
  link_id uuid not null references referral_links (id) on delete restrict,
  program text not null check (program in ('affiliate', 'referral')),
  attribution_source text not null
    check (attribution_source in
      ('cart_attribute', 'discount_code', 'customer_journey')),
  -- Shadow-Modus erzeugt ausschließlich 'candidate'.
  status text not null default 'candidate'
    check (status in ('candidate', 'confirmed', 'rejected')),
  rejection_reason text,
  is_first_order boolean,
  occurred_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index order_attributions_order_key
  on order_attributions (shopify_order_id);

create trigger order_attributions_touch_updated_at
  before update on order_attributions
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Provisions-Ledger (append-only: Stornos als Gegenbuchung, kein Update
-- der Beträge in place)
-- ---------------------------------------------------------------------------

create table payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references affiliate_partners (id)
    on delete restrict,
  period_start date not null,
  period_end date not null,
  currency text not null,
  total_amount numeric(12, 2) not null,
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'paid')),
  approved_by uuid,
  approved_at timestamptz,
  paid_at timestamptz,
  reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start)
);

create trigger payouts_touch_updated_at
  before update on payouts
  for each row execute function affiliate_touch_updated_at();

create table commission_entries (
  id uuid primary key default gen_random_uuid(),
  attribution_id uuid not null references order_attributions (id)
    on delete restrict,
  partner_id uuid not null references affiliate_partners (id)
    on delete restrict,
  entry_type text not null check (entry_type in ('earned', 'reversal')),
  -- Snapshot des Satzes zum Bestellzeitpunkt; spätere Satzänderungen
  -- verändern bestehende Buchungen nie.
  rate_percent_snapshot numeric(5, 2) not null,
  base_amount numeric(12, 2) not null,
  amount numeric(12, 2) not null,
  currency text not null,
  status text not null default 'pending'
    check (status in
      ('pending', 'confirmed', 'reversed', 'approved_for_payout', 'paid')),
  payout_id uuid references payouts (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (entry_type = 'earned' and amount >= 0)
    or (entry_type = 'reversal' and amount <= 0)
  )
);

-- Höchstens eine Earned-Buchung je Zuordnung; Reversals können mehrfach
-- auftreten (Teil-Rückerstattungen).
create unique index commission_entries_earned_unique_idx
  on commission_entries (attribution_id)
  where entry_type = 'earned';

create index commission_entries_partner_status_idx
  on commission_entries (partner_id, status);

create trigger commission_entries_touch_updated_at
  before update on commission_entries
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Rabattbelohnungen (Modell B) – Erstellung in Shopify erst nach Freigabe
-- der Live-Phase; eine Belohnung je attributierter Erstbestellung
-- ---------------------------------------------------------------------------

create table reward_discount_codes (
  id uuid primary key default gen_random_uuid(),
  referral_customer_id uuid not null references referral_customers (id)
    on delete restrict,
  attribution_id uuid not null references order_attributions (id)
    on delete restrict,
  code text,
  shopify_discount_id text,
  percent numeric(5, 2) not null check (percent > 0 and percent <= 100),
  expires_at timestamptz,
  status text not null default 'pending_wait'
    check (status in
      ('pending_wait', 'created', 'delivered', 'redeemed', 'expired',
       'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index reward_discount_codes_attribution_key
  on reward_discount_codes (attribution_id);

create trigger reward_discount_codes_touch_updated_at
  before update on reward_discount_codes
  for each row execute function affiliate_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Konfigurierbare Programmregeln (statt Hardcoding)
-- ---------------------------------------------------------------------------

create table program_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into program_settings (key, value) values
  ('referral_reward_percent', '15'::jsonb),
  ('referral_reward_validity_days', '90'::jsonb),
  ('referral_reward_wait_days', '14'::jsonb),
  ('tracking_window_days', '30'::jsonb);

-- ---------------------------------------------------------------------------
-- Audit-Log (zweckgebunden, append-only)
-- ---------------------------------------------------------------------------

create table affiliate_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null
    check (actor_type in ('admin', 'coach', 'partner', 'system')),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create index affiliate_audit_log_entity_idx
  on affiliate_audit_log (entity, entity_id);

-- ---------------------------------------------------------------------------
-- RLS und Rechte: kein Browserzugriff, nur service_role über Server-APIs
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
    execute format('alter table %I enable row level security', t);
    execute format(
      'revoke all on table %I from public, anon, authenticated', t);
    execute format(
      'grant select, insert, update on table %I to service_role', t);
    execute format(
      'create policy %I on %I for all to service_role '
      || 'using (true) with check (true)',
      t || '_service_role_all', t);
  end loop;
end;
$$;

-- Kein DELETE-Grant: Ledger, Events und Audit-Log sind append-only;
-- Korrekturen erfolgen als Gegenbuchung oder Statuswechsel.

commit;
