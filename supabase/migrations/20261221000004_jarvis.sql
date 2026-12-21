-- Phase 3 : Jarvis classe les niches.
-- Tous les chiffres viennent d'ici (SQL), jamais d'un modèle d'IA.
-- Score 0-100 = poids de l'utilisateur × trois notes 0-100 :
--   demande      : ventes par jour (rang parmi les niches)
--   marge        : médiane vendue − (prix d'achat typique + frais + port) (rang)
--   concurrence  : peu d'annonces actives par vente = bon (rang inversé)

create or replace function public.niche_ranking(p_days int default 30, p_min_sales int default 5)
returns table (
  niche_id bigint,
  label text,
  brand text,
  category text,
  size text,
  sold int,
  sold_per_day numeric,
  active int,
  sold_median numeric,
  buy_typical numeric,
  est_margin numeric,
  median_hours_to_sell numeric,
  trend_pct numeric,
  note_demande int,
  note_marge int,
  note_concurrence int,
  score int
)
language sql
stable
security invoker
set search_path = ''
as $$
  with s as (
    select coalesce(us.score_weights, '{"demande":0.4,"marge":0.35,"concurrence":0.25}'::jsonb) w,
           coalesce(us.default_shipping, 3.5) ship
    from (select 1) one
    left join public.user_settings us on us.user_id = (select auth.uid())
  ),
  agg as (
    select
      d.niche_id,
      sum(d.sold_count)::int sold,
      sum(d.sold_count) filter (where d.day > current_date - 7) sold_7,
      sum(d.sold_count) filter (where d.day <= current_date - 7 and d.day > current_date - 14) sold_prev_7,
      (array_agg(d.active_count order by d.day desc))[1] active,
      percentile_cont(0.5) within group (order by d.sold_median) sold_median,
      percentile_cont(0.5) within group (order by d.active_p25) buy_typical,
      percentile_cont(0.5) within group (order by d.median_hours_to_sell) hours
    from public.niche_stats_daily d
    where d.day > current_date - p_days
    group by d.niche_id
    having sum(d.sold_count) >= p_min_sales
  ),
  calc as (
    select a.*,
      round(a.sold::numeric / p_days, 2) per_day,
      -- marge si on achète au prix bas habituel (P25 des annonces actives) :
      -- protection acheteur 0,70 € + 5 %, port, 0,30 € d'emballage
      round((a.sold_median - (a.buy_typical * 1.05 + 0.70 + (select ship from s) + 0.30))::numeric, 2) margin,
      case when a.sold_prev_7 > 0 then round((a.sold_7 - a.sold_prev_7) * 100.0 / a.sold_prev_7, 0) end trend,
      coalesce(a.active, 0)::numeric / nullif(a.sold, 0) pressure
    from agg a
  ),
  notes as (
    select c.*,
      round(100 * percent_rank() over (order by c.per_day))::int n_dem,
      round(100 * percent_rank() over (order by c.margin nulls first))::int n_mar,
      round(100 * percent_rank() over (order by c.pressure desc nulls first))::int n_con
    from calc c
  )
  select
    n.niche_id, ni.label, b.name, c.name, ni.size,
    n.sold, n.per_day, coalesce(n.active, 0), round(n.sold_median::numeric, 2), round(n.buy_typical::numeric, 2),
    n.margin, round(n.hours::numeric, 0), n.trend,
    n.n_dem, n.n_mar, n.n_con,
    round(
      (n.n_dem * ((select w from s)->>'demande')::numeric
     + n.n_mar * ((select w from s)->>'marge')::numeric
     + n.n_con * ((select w from s)->>'concurrence')::numeric)
     / nullif(((select w from s)->>'demande')::numeric + ((select w from s)->>'marge')::numeric + ((select w from s)->>'concurrence')::numeric, 0)
    )::int
  from notes n
  join public.niches ni on ni.id = n.niche_id
  left join public.brands b on b.id = ni.brand_id
  left join public.categories c on c.id = ni.category_id
  order by 17 desc, n.sold desc
  limit 200;
$$;

grant execute on function public.niche_ranking(int, int) to authenticated;
revoke execute on function public.niche_ranking(int, int) from anon, public;

-- Historique jour par jour d'une niche (graphique de la fiche niche)
create or replace function public.niche_history(p_niche bigint, p_days int default 30)
returns table (day date, sold int, active int, sold_median numeric, active_median numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.day, d.sold_count, d.active_count, d.sold_median, d.active_median
  from public.niche_stats_daily d
  where d.niche_id = p_niche and d.day > current_date - p_days
  order by d.day;
$$;
grant execute on function public.niche_history(bigint, int) to authenticated;
revoke execute on function public.niche_history(bigint, int) from anon, public;

-- INF-04 : alerte si le bot ne donne plus signe de vie depuis 10 minutes.
-- pg_cron vérifie chaque minute ; une seule alerte par panne.
create extension if not exists pg_cron;

create or replace function public.check_bot_heartbeat()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  beat timestamptz;
  owner uuid;
begin
  select heartbeat_at into beat from public.bot_status where id = 'main';
  if beat is null or beat > now() - interval '10 minutes' then
    return;
  end if;
  select id into owner from auth.users order by created_at limit 1;
  if owner is null then
    return;
  end if;
  if exists (
    select 1 from public.alerts
    where user_id = owner and kind = 'bot_hors_ligne' and created_at > beat
  ) then
    return;
  end if;
  insert into public.alerts (user_id, kind, level, title, body, channels)
  values (owner, 'bot_hors_ligne', 'pepite', 'Le bot est hors ligne',
          'Aucun signe de vie depuis ' || to_char(beat at time zone 'Europe/Paris', 'HH24:MI') || '. Vérifie que le PC est allumé.',
          array['push']);
end;
$$;
revoke execute on function public.check_bot_heartbeat() from public, anon, authenticated;

select cron.schedule('flair-bot-heartbeat', '* * * * *', 'select public.check_bot_heartbeat()');
