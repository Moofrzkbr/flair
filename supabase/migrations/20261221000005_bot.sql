-- Étape 2 : fonctions utilisées par le bot (clé service_role uniquement)
-- et tâches automatiques pg_cron (statistiques, purge).

-- ---------------------------------------------------------------------
-- 1. Statistiques des niches
-- Pour un jour donné : compteurs du jour + prix vendus sur 30 jours glissants
-- (sinon une seule vente ferait la médiane).
-- ---------------------------------------------------------------------
create or replace function public.refresh_niche_stats(p_day date default current_date)
returns integer
language sql
security definer
set search_path = ''
as $$
  with day_bounds as (
    select (p_day::timestamp at time zone 'Europe/Paris') d0,
           ((p_day + 1)::timestamp at time zone 'Europe/Paris') d1
  ),
  touched as (
    select distinct l.niche_id
    from public.listings l, day_bounds b
    where l.niche_id is not null
      and (l.first_seen_at >= b.d0 - interval '30 days' or l.sold_detected_at >= b.d0 - interval '30 days')
  ),
  stats as (
    select
      t.niche_id,
      count(*) filter (where l.status = 'active' and l.first_seen_at < b.d1) active_count,
      count(*) filter (where l.first_seen_at >= b.d0 and l.first_seen_at < b.d1) new_count,
      count(*) filter (where l.sold_detected_at >= b.d0 and l.sold_detected_at < b.d1) sold_count,
      percentile_cont(0.25) within group (order by l.price) filter (where l.sold_detected_at >= b.d1 - interval '30 days' and l.sold_detected_at < b.d1) sold_p25,
      percentile_cont(0.5)  within group (order by l.price) filter (where l.sold_detected_at >= b.d1 - interval '30 days' and l.sold_detected_at < b.d1) sold_median,
      percentile_cont(0.75) within group (order by l.price) filter (where l.sold_detected_at >= b.d1 - interval '30 days' and l.sold_detected_at < b.d1) sold_p75,
      percentile_cont(0.25) within group (order by l.price) filter (where l.status = 'active') active_p25,
      percentile_cont(0.5)  within group (order by l.price) filter (where l.status = 'active') active_median,
      percentile_cont(0.75) within group (order by l.price) filter (where l.status = 'active') active_p75,
      percentile_cont(0.5) within group (
        order by extract(epoch from (l.sold_detected_at - coalesce(l.posted_at, l.first_seen_at))) / 3600
      ) filter (where l.sold_detected_at >= b.d1 - interval '30 days' and l.sold_detected_at < b.d1) hours
    from touched t
    join public.listings l on l.niche_id = t.niche_id
    cross join day_bounds b
    group by t.niche_id
  ),
  up as (
    insert into public.niche_stats_daily as n (
      niche_id, day, active_count, new_count, sold_count,
      sold_p25, sold_median, sold_p75, active_p25, active_median, active_p75, median_hours_to_sell
    )
    select niche_id, p_day, active_count, new_count, sold_count,
           round(sold_p25::numeric, 2), round(sold_median::numeric, 2), round(sold_p75::numeric, 2),
           round(active_p25::numeric, 2), round(active_median::numeric, 2), round(active_p75::numeric, 2),
           round(hours::numeric, 2)
    from stats
    on conflict (niche_id, day) do update set
      active_count = excluded.active_count, new_count = excluded.new_count, sold_count = excluded.sold_count,
      sold_p25 = excluded.sold_p25, sold_median = excluded.sold_median, sold_p75 = excluded.sold_p75,
      active_p25 = excluded.active_p25, active_median = excluded.active_median, active_p75 = excluded.active_p75,
      median_hours_to_sell = excluded.median_hours_to_sell
    returning 1
  )
  select count(*)::int from up;
$$;
revoke execute on function public.refresh_niche_stats(date) from public, anon, authenticated;
grant execute on function public.refresh_niche_stats(date) to service_role;

-- ---------------------------------------------------------------------
-- 2. File IA : prendre une tâche sans conflit (CONTRAT-BOT §4)
-- ---------------------------------------------------------------------
create or replace function public.claim_ai_job()
returns setof public.ai_jobs
language sql
security definer
set search_path = ''
as $$
  -- une tâche bloquée depuis plus de 5 minutes (bot planté) repasse en attente
  with reset as (
    update public.ai_jobs set status = 'en_attente', started_at = null
    where status = 'en_cours' and started_at < now() - interval '5 minutes'
    returning 1
  )
  update public.ai_jobs set status = 'en_cours', started_at = now()
  where id = (
    select id from public.ai_jobs
    where status = 'en_attente'
    order by priority, created_at
    for update skip locked
    limit 1
  )
  returning *;
$$;
revoke execute on function public.claim_ai_job() from public, anon, authenticated;
grant execute on function public.claim_ai_job() to service_role;

-- ---------------------------------------------------------------------
-- 3. Marque mal écrite dans un titre (« carhart » → Carhartt)
-- ---------------------------------------------------------------------
create or replace function public.guess_brand(p_text text)
returns table (brand_id bigint, name text, written text, score real)
language sql
stable
security definer
set search_path = ''
as $$
  select c.brand_id, b.name, c.word, c.sim
  from (
    select b.id brand_id, w.word, extensions.similarity(lower(w.word), lower(b.name)) sim
    from regexp_split_to_table(p_text, '[^[:alnum:]]+') w(word)
    cross join public.brands b
    where length(w.word) >= 4 and lower(b.name) operator(extensions.%) lower(w.word)
    union all
    select a.brand_id, w.word, extensions.similarity(lower(w.word), lower(a.alias))
    from regexp_split_to_table(p_text, '[^[:alnum:]]+') w(word)
    join public.brand_aliases a on lower(a.alias) operator(extensions.%) lower(w.word)
    where length(w.word) >= 4
  ) c
  join public.brands b on b.id = c.brand_id
  where c.sim >= 0.45
  order by c.sim desc
  limit 1;
$$;
revoke execute on function public.guess_brand(text) from public, anon, authenticated;
grant execute on function public.guess_brand(text) to service_role;

-- ---------------------------------------------------------------------
-- 4. Purge nocturne (CONTRAT-BOT §5) : la base gratuite fait 500 Mo
-- ---------------------------------------------------------------------
create or replace function public.purge_old()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- les statistiques d'hier sont figées avant de supprimer quoi que ce soit
  perform public.refresh_niche_stats(current_date - 1);

  delete from public.listings l
  where l.first_seen_at < now() - interval '30 days'
    and l.status in ('active', 'removed', 'sold')
    -- une vente reste 30 jours pour la médiane glissante
    and (l.status <> 'sold' or l.sold_detected_at < now() - interval '30 days')
    and not l.keep
    and not exists (select 1 from public.filter_matches m where m.listing_id = l.id)
    and not exists (select 1 from public.favorites f where f.listing_id = l.id)
    and not exists (select 1 from public.stock_items s where s.listing_id = l.id);

  delete from public.listing_snapshots where observed_at < now() - interval '30 days';
  delete from public.bot_events where at < now() - interval '14 days';
  delete from public.alerts where created_at < now() - interval '30 days' and read_at is not null;
  delete from public.niche_stats_daily where day < current_date - 180;
end;
$$;
revoke execute on function public.purge_old() from public, anon, authenticated;

select cron.schedule('flair-niche-stats', '*/30 * * * *', 'select public.refresh_niche_stats(current_date)');
select cron.schedule('flair-purge', '20 3 * * *', 'select public.purge_old()');
