-- Le bot peut tourner SANS la clé service_role : il se connecte avec le compte Flair
-- (e-mail + mot de passe) et la clé publique. RLS reste active partout.
-- C'est sûr ici parce que Flair n'accepte qu'UN seul compte (trigger single_user_guard) :
-- « connecté » = le propriétaire. Les visiteurs non connectés (anon) n'ont toujours rien.

do $$
declare t text;
begin
  -- Référentiels et données de marché écrits par le bot
  foreach t in array array[
    'brands', 'brand_aliases', 'categories', 'sellers', 'niches',
    'listings', 'listing_photos', 'listing_snapshots', 'niche_stats_daily'
  ] loop
    execute format('create policy "ecriture du bot (insert)" on public.%I for insert to authenticated with check (true)', t);
    execute format('create policy "ecriture du bot (update)" on public.%I for update to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Battement de cœur et journal
create policy "ecriture du bot (insert)" on public.bot_status for insert to authenticated with check (id = 'main');
create policy "ecriture du bot (update)" on public.bot_status for update to authenticated using (id = 'main') with check (id = 'main');
create policy "ecriture du bot (insert)" on public.bot_events for insert to authenticated with check (true);

-- Fonctions du bot : aussi utilisables par le compte connecté
grant execute on function public.claim_ai_job() to authenticated;
grant execute on function public.guess_brand(text) to authenticated;
