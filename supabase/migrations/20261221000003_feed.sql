-- Phase 2 : le feed.
-- Une seule fonction assemble ce dont la carte d'annonce a besoin.
-- security invoker : les règles RLS de l'utilisateur connecté s'appliquent.

create or replace function public.feed(
  p_limit int default 40,
  p_before timestamptz default null,
  p_filter uuid default null,
  p_sort text default 'recent'
)
returns table (
  listing_id bigint,
  matched_at timestamptz,
  filter_id uuid,
  filter_name text,
  url text,
  title text,
  brand text,
  size text,
  condition text,
  photo_url text,
  photo_count int,
  price numeric,
  total_price numeric,
  seen_at timestamptz,
  status text,
  seller_login text,
  seller_rating numeric,
  seller_reviews int,
  verdict text,
  est_margin numeric,
  max_buy_price numeric,
  discount_pct numeric,
  sold_p25 numeric,
  sold_median numeric,
  sold_p75 numeric,
  sold_sample int,
  median_hours_to_sell numeric,
  counterfeit_risk text,
  misspelled_brand text,
  favorite boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with m as (
    -- Une annonce peut passer plusieurs filtres : on garde le match le plus récent.
    select distinct on (fm.listing_id) fm.*
    from public.filter_matches fm
    where fm.user_id = (select auth.uid())
      and (p_filter is null or fm.filter_id = p_filter)
    order by fm.listing_id, fm.matched_at desc
  )
  select
    l.id, m.matched_at, m.filter_id, f.name,
    l.url, l.title, coalesce(b.name, l.brand_raw), l.size, l.condition::text,
    l.first_photo_url, l.photo_count, l.price, l.total_price,
    coalesce(l.posted_at, l.first_seen_at), l.status::text,
    s.login, s.rating, s.reviews_count,
    m.verdict, m.est_margin, m.max_buy_price, m.discount_pct,
    st.sold_p25, st.sold_median, st.sold_p75, st.sold_count, st.median_hours_to_sell,
    l.signals->>'counterfeit_risk', l.signals->>'misspelled_brand',
    exists (select 1 from public.favorites fa where fa.listing_id = l.id and fa.user_id = (select auth.uid()))
  from m
  join public.listings l on l.id = m.listing_id
  left join public.filters f on f.id = m.filter_id
  left join public.brands b on b.id = l.brand_id
  left join public.sellers s on s.id = l.seller_id
  left join lateral (
    -- Statistiques sur 30 jours glissants de la niche
    select
      sum(d.sold_count)::int as sold_count,
      max(d.sold_p25) filter (where d.day = (select max(day) from public.niche_stats_daily where niche_id = l.niche_id)) as sold_p25,
      max(d.sold_median) filter (where d.day = (select max(day) from public.niche_stats_daily where niche_id = l.niche_id)) as sold_median,
      max(d.sold_p75) filter (where d.day = (select max(day) from public.niche_stats_daily where niche_id = l.niche_id)) as sold_p75,
      avg(d.median_hours_to_sell) as median_hours_to_sell
    from public.niche_stats_daily d
    where d.niche_id = l.niche_id and d.day > current_date - 30
  ) st on true
  where (p_before is null or m.matched_at < p_before)
    and l.status in ('active', 'reserved')
    and not exists (
      select 1 from public.hidden_items h
      where h.user_id = (select auth.uid())
        and ((h.kind = 'listing' and h.ref = l.id::text)
          or (h.kind = 'seller' and h.ref = l.seller_id::text)
          or (h.kind = 'brand' and h.ref = l.brand_id::text))
    )
  order by
    case when p_sort = 'marge' then m.est_margin end desc nulls last,
    case when p_sort = 'prix' then l.total_price end asc,
    case when p_sort = 'remise' then m.discount_pct end asc nulls last,
    m.matched_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

grant execute on function public.feed(int, timestamptz, uuid, text) to authenticated;
revoke execute on function public.feed(int, timestamptz, uuid, text) from anon, public;
