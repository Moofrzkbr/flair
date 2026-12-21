-- =====================================================================
-- Flair — migration 1 : schéma de base
-- C'est « le contrat » entre le site (Vercel) et le bot (PC Windows).
-- Le bot écrit avec la clé service_role (qui ignore RLS) ;
-- le site lit/écrit avec la clé publique + la session de l'utilisateur (RLS).
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. Référentiel marché (écrit par le bot, lu par le site)
-- ---------------------------------------------------------------------

create table public.brands (
  id              bigint generated always as identity primary key,
  vinted_brand_id bigint unique,
  name            text not null,
  slug            text not null unique,
  -- marque souvent contrefaite → déclenche l'analyse authenticité
  counterfeit_risk boolean not null default false,
  created_at      timestamptz not null default now()
);
create index brands_name_trgm on public.brands using gin (name extensions.gin_trgm_ops);

-- Fautes / variantes connues (« carhart », « ralf lauren »…)
create table public.brand_aliases (
  id       bigint generated always as identity primary key,
  brand_id bigint not null references public.brands(id) on delete cascade,
  alias    text not null,
  kind     text not null default 'typo' check (kind in ('typo', 'variant', 'model')),
  unique (brand_id, alias)
);
create index brand_aliases_alias_trgm on public.brand_aliases using gin (alias extensions.gin_trgm_ops);

-- Catégories Vinted (catalogue « Vêtements » uniquement)
create table public.categories (
  id                bigint generated always as identity primary key,
  vinted_catalog_id bigint not null unique,
  parent_id         bigint references public.categories(id) on delete set null,
  name              text not null,
  path              text not null,              -- « Hommes > Vestes > Vestes en jean »
  gender            text check (gender in ('femmes', 'hommes', 'enfants', 'mixte'))
);

create table public.sellers (
  id               bigint primary key,           -- id Vinted du membre
  login            text not null,
  rating           numeric(3,2),                 -- 0 à 5
  reviews_count    integer not null default 0,
  country          text,
  city             text,
  last_active_at   timestamptz,
  member_since     timestamptz,
  items_count      integer,
  updated_at       timestamptz not null default now()
);

-- Une niche = marque × catégorie (× taille facultative).
-- Elles sont DÉCOUVERTES AUTOMATIQUEMENT à partir des annonces collectées.
create table public.niches (
  id          bigint generated always as identity primary key,
  key         text not null unique,              -- « b123:c456 » ou « b123:c456:M »
  brand_id    bigint not null references public.brands(id) on delete cascade,
  category_id bigint not null references public.categories(id) on delete cascade,
  size        text,
  label       text not null,                     -- « Carhartt · Vestes · M »
  created_at  timestamptz not null default now()
);
create index niches_brand_idx on public.niches (brand_id);
create index niches_category_idx on public.niches (category_id);

create table public.listings (
  id                bigint primary key,          -- id Vinted de l'annonce
  url               text not null,
  title             text not null,
  description       text,                        -- rempli quand la fiche détaillée est récupérée
  brand_id          bigint references public.brands(id) on delete set null,
  brand_raw         text,                        -- marque telle qu'écrite par le vendeur
  category_id       bigint references public.categories(id) on delete set null,
  niche_id          bigint references public.niches(id) on delete set null,
  size              text,
  condition         text check (condition in ('neuf_etiquette', 'neuf', 'tres_bon', 'bon', 'satisfaisant')),
  color             text,
  material          text,
  price             numeric(10,2) not null check (price >= 0),
  currency          text not null default 'EUR',
  buyer_fee         numeric(10,2) not null default 0,   -- protection acheteur
  shipping_estimate numeric(10,2) not null default 0,
  total_price       numeric(10,2) generated always as (price + buyer_fee + shipping_estimate) stored,
  country           text not null default 'FR',
  seller_id         bigint references public.sellers(id) on delete set null,
  favourites_count  integer,
  views_count       integer,
  photo_count       integer not null default 0,
  first_photo_url   text,                        -- affichée tout de suite, avant les détails
  status            text not null default 'active' check (status in ('active', 'reserved', 'sold', 'removed')),
  posted_at         timestamptz,                 -- date de mise en ligne côté Vinted
  first_seen_at     timestamptz not null default now(),
  last_checked_at   timestamptz not null default now(),
  sold_detected_at  timestamptz,
  details_fetched_at timestamptz,
  price_drops       integer not null default 0,
  -- signaux calculés par le bot (lot, vendeur pressé, faute de marque…)
  signals           jsonb not null default '{}'::jsonb,
  -- conservée après la purge si l'annonce a servi aux statistiques
  keep              boolean not null default false
);
create index listings_first_seen_idx on public.listings (first_seen_at desc);
create index listings_status_idx on public.listings (status, last_checked_at);
create index listings_niche_idx on public.listings (niche_id, status);
create index listings_seller_idx on public.listings (seller_id);
create index listings_title_trgm on public.listings using gin (title extensions.gin_trgm_ops);

create table public.listing_photos (
  listing_id bigint not null references public.listings(id) on delete cascade,
  position   smallint not null,
  url        text not null,                       -- lien Vinted, la photo n'est jamais copiée
  thumb_url  text,
  width      integer,
  height     integer,
  primary key (listing_id, position)
);

-- Une ligne à chaque fois que le bot repasse sur une annonce
create table public.listing_snapshots (
  id               bigint generated always as identity primary key,
  listing_id       bigint not null references public.listings(id) on delete cascade,
  observed_at      timestamptz not null default now(),
  price            numeric(10,2) not null,
  status           text not null,
  favourites_count integer
);
create index listing_snapshots_listing_idx on public.listing_snapshots (listing_id, observed_at desc);

-- Agrégats quotidiens : survivent à la purge des annonces (limite 500 Mo)
create table public.niche_stats_daily (
  niche_id            bigint not null references public.niches(id) on delete cascade,
  day                 date not null,
  active_count        integer not null default 0,
  new_count           integer not null default 0,
  sold_count          integer not null default 0,
  sold_p25            numeric(10,2),
  sold_median         numeric(10,2),
  sold_p75            numeric(10,2),
  active_p25          numeric(10,2),
  active_median       numeric(10,2),
  active_p75          numeric(10,2),
  median_hours_to_sell numeric(10,2),
  primary key (niche_id, day)
);

-- Fiches de référence authenticité (enrichissables par l'utilisateur)
create table public.auth_reference_points (
  id          bigint generated always as identity primary key,
  brand_id    bigint not null references public.brands(id) on delete cascade,
  area        text not null,                      -- « étiquette intérieure », « logo poitrine »…
  description text not null,
  image_url   text,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Données personnelles (une ligne = un utilisateur, RLS user_id)
-- ---------------------------------------------------------------------

create table public.user_settings (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  monthly_goal     numeric(10,2) not null default 500,
  min_margin       numeric(10,2) not null default 8,      -- marge minimum voulue (€)
  default_shipping numeric(10,2) not null default 3.50,   -- port de revente moyen
  -- poids de la formule du score de niche (somme = 1), visibles et réglables
  score_weights    jsonb not null default '{"demande": 0.4, "marge": 0.35, "concurrence": 0.25}'::jsonb,
  -- rythme du bot (secondes entre deux requêtes)
  bot_interval_s   integer not null default 8 check (bot_interval_s between 3 and 600),
  quiet_hours      jsonb not null default '{"enabled": true, "from": "23:00", "to": "07:30"}'::jsonb,
  channels         jsonb not null default '{"push": true, "sound": true, "discord": false, "telegram": false}'::jsonb,
  discord_webhook  text,
  telegram_chat_id text,
  feature_flags    jsonb not null default '{}'::jsonb,
  theme            text not null default 'auto' check (theme in ('auto', 'clair', 'sombre')),
  updated_at       timestamptz not null default now()
);

create table public.filters (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  is_active   boolean not null default true,
  -- critères : voir CONTRAT-BOT.md (keywords, exclude, brand_ids, sizes, conditions,
  -- category_ids, price_min, price_max, countries, min_photos, min_rating, min_reviews,
  -- min_margin, min_score, misspelled_only)
  criteria    jsonb not null default '{}'::jsonb,
  source_url  text,                               -- URL de recherche Vinted importée
  schedule    jsonb,                              -- jours / heures d'activité (FILT-07)
  alert_level text not null default 'normal' check (alert_level in ('silencieux', 'normal', 'pepite')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index filters_user_idx on public.filters (user_id);

create table public.filter_matches (
  filter_id  uuid not null references public.filters(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  matched_at timestamptz not null default now(),
  -- infos Jarvis calculées au moment du match
  est_resale    numeric(10,2),
  est_margin    numeric(10,2),
  max_buy_price numeric(10,2),
  discount_pct  numeric(6,2),
  verdict       text check (verdict in ('pepite', 'bonne_affaire', 'prix_marche', 'trop_cher', 'inconnu')),
  primary key (filter_id, listing_id)
);
create index filter_matches_user_time_idx on public.filter_matches (user_id, matched_at desc);

create table public.alerts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  listing_id bigint references public.listings(id) on delete cascade,
  filter_id  uuid references public.filters(id) on delete set null,
  kind       text not null default 'nouvelle_annonce'
             check (kind in ('nouvelle_annonce', 'baisse_prix', 'vendeur_suivi', 'bot_hors_ligne', 'rapport')),
  level      text not null default 'normal' check (level in ('silencieux', 'normal', 'pepite')),
  title      text not null,
  body       text,
  channels   text[] not null default '{}',
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index alerts_user_idx on public.alerts (user_id, created_at desc);

create table public.push_subscriptions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create table public.favorites (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.hidden_items (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('listing', 'seller', 'brand')),
  ref        text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

-- CRM : achats, stock, ventes
create table public.purchase_lots (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label      text not null,
  total_cost numeric(10,2) not null check (total_cost >= 0),
  source     text not null default 'vinted',
  bought_at  date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.stock_items (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id      bigint references public.listings(id) on delete set null,
  lot_id          uuid references public.purchase_lots(id) on delete set null,
  niche_id        bigint references public.niches(id) on delete set null,
  brand_id        bigint references public.brands(id) on delete set null,
  title           text not null,
  size            text,
  source          text not null default 'vinted'
                  check (source in ('vinted', 'friperie', 'vide_grenier', 'depot_vente', 'lot', 'autre')),
  purchase_price  numeric(10,2) not null default 0,
  purchase_fees   numeric(10,2) not null default 0,
  inbound_shipping numeric(10,2) not null default 0,
  bought_at       date not null default current_date,
  status          text not null default 'a_recevoir'
                  check (status in ('a_recevoir', 'recu', 'a_photographier', 'en_ligne', 'reserve',
                                    'vendu', 'envoye', 'termine', 'litige', 'retour')),
  location        text,                            -- « bac 3 »
  listed_price    numeric(10,2),
  listed_at       date,
  authenticity    text not null default 'inconnu' check (authenticity in ('inconnu', 'authentique', 'contrefacon')),
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index stock_items_user_idx on public.stock_items (user_id, status);

create table public.sales (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stock_item_id uuid not null references public.stock_items(id) on delete cascade,
  platform      text not null default 'vinted'
                check (platform in ('vinted', 'leboncoin', 'ebay', 'facebook', 'main_propre', 'autre')),
  sale_price    numeric(10,2) not null check (sale_price >= 0),
  platform_fees numeric(10,2) not null default 0,
  shipping_cost numeric(10,2) not null default 0,
  sold_at       date not null default current_date,
  created_at    timestamptz not null default now()
);
create index sales_user_idx on public.sales (user_id, sold_at desc);

create table public.expenses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label      text not null,
  category   text not null default 'autre' check (category in ('emballage', 'transport', 'abonnement', 'materiel', 'autre')),
  amount     numeric(10,2) not null check (amount >= 0),
  spent_at   date not null default current_date,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. Pilotage du bot et file de tâches IA
-- ---------------------------------------------------------------------

-- Une seule ligne « main », réécrite toutes les 30 s par le bot
create table public.bot_status (
  id                 text primary key default 'main',
  version            text,
  started_at         timestamptz,
  heartbeat_at       timestamptz not null default now(),
  last_request_at    timestamptz,
  listings_last_hour integer not null default 0,
  requests_last_hour integer not null default 0,
  errors_last_hour   integer not null default 0,
  backoff_until      timestamptz,                -- pause automatique après 429/403
  ram_free_mb        integer,
  ram_total_mb       integer,
  disk_free_gb       numeric(8,2),
  ai_state           text not null default 'hors_ligne' check (ai_state in ('pret', 'occupe', 'pause_ram', 'hors_ligne')),
  ai_model_text      text,
  ai_model_vision    text,
  ai_avg_ms          integer,
  message            text,
  details            jsonb not null default '{}'::jsonb
);

create table public.bot_commands (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  command    text not null check (command in ('redemarrer', 'mettre_a_jour', 'pause', 'reprendre', 'diagnostic')),
  status     text not null default 'en_attente' check (status in ('en_attente', 'en_cours', 'termine', 'echec')),
  result     text,
  created_at timestamptz not null default now(),
  picked_at  timestamptz,
  done_at    timestamptz
);

create table public.bot_events (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  level   text not null default 'info' check (level in ('debug', 'info', 'warn', 'error')),
  source  text not null default 'bot',
  message text not null,
  data    jsonb
);
create index bot_events_at_idx on public.bot_events (at desc);

-- File de tâches IA : le site crée, le PC du bot traite une tâche à la fois
create table public.ai_jobs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('chat', 'scan_terrain', 'authenticite', 'annonce',
                                            'studio_photo', 'coach_photo', 'rapport')),
  -- 1 = le plus urgent (scan terrain) … 9 = rapports
  priority    smallint not null default 5 check (priority between 1 and 9),
  status      text not null default 'en_attente' check (status in ('en_attente', 'en_cours', 'termine', 'echec', 'annule')),
  input       jsonb not null default '{}'::jsonb,
  result      jsonb,
  error       text,
  model       text,
  duration_ms integer,
  ram_used_mb integer,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz
);
create index ai_jobs_queue_idx on public.ai_jobs (status, priority, created_at);
create index ai_jobs_user_idx on public.ai_jobs (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4. Row Level Security : activée PARTOUT
-- ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'brands','brand_aliases','categories','sellers','niches','listings','listing_photos',
    'listing_snapshots','niche_stats_daily','auth_reference_points','user_settings','filters',
    'filter_matches','alerts','push_subscriptions','favorites','hidden_items','purchase_lots',
    'stock_items','sales','expenses','bot_status','bot_commands','bot_events','ai_jobs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Données marché : lecture seule pour un utilisateur connecté (écriture = bot / service_role)
do $$
declare t text;
begin
  foreach t in array array[
    'brands','brand_aliases','categories','sellers','niches','listings','listing_photos',
    'listing_snapshots','niche_stats_daily','bot_status','bot_events'
  ] loop
    execute format('create policy "lecture connectee" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

create policy "lecture connectee" on public.auth_reference_points for select to authenticated using (true);
create policy "ajout de ses fiches" on public.auth_reference_points for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "modif de ses fiches" on public.auth_reference_points for update to authenticated
  using (created_by = (select auth.uid()));
create policy "suppression de ses fiches" on public.auth_reference_points for delete to authenticated
  using (created_by = (select auth.uid()));

-- Données personnelles : chacun ne voit et ne modifie que les siennes
do $$
declare t text;
begin
  foreach t in array array[
    'user_settings','filters','filter_matches','alerts','push_subscriptions','favorites',
    'hidden_items','purchase_lots','stock_items','sales','expenses','bot_commands','ai_jobs'
  ] loop
    execute format(
      'create policy "proprietaire" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 5. Temps réel : tables diffusées au site
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table
  public.filter_matches, public.listings, public.listing_photos, public.alerts,
  public.bot_status, public.bot_commands, public.ai_jobs, public.filters;

-- ---------------------------------------------------------------------
-- 6. Utilitaires
-- ---------------------------------------------------------------------

-- updated_at automatique
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger filters_touch before update on public.filters
  for each row execute function public.touch_updated_at();
create trigger stock_items_touch before update on public.stock_items
  for each row execute function public.touch_updated_at();
create trigger user_settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- Outil personnel : un seul compte autorisé. Le 2e inscrit est refusé.
create or replace function public.single_user_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from auth.users) >= 1 then
    raise exception 'Inscriptions fermées : Flair est un outil personnel.';
  end if;
  return new;
end $$;
create trigger single_user_guard before insert on auth.users
  for each row execute function public.single_user_guard();

-- Réglages créés automatiquement à l'inscription
create or replace function public.create_user_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger create_user_settings after insert on auth.users
  for each row execute function public.create_user_settings();

-- Espace utilisé (affiché dans Réglages, limite gratuite = 500 Mo)
create or replace function public.storage_usage()
returns table (database_bytes bigint, limit_bytes bigint, listings_count bigint, snapshots_count bigint)
language sql security definer set search_path = '' stable as $$
  select pg_database_size(current_database()),
         500::bigint * 1024 * 1024,
         (select count(*) from public.listings),
         (select count(*) from public.listing_snapshots);
$$;
revoke execute on function public.storage_usage() from public, anon;
grant execute on function public.storage_usage() to authenticated;
