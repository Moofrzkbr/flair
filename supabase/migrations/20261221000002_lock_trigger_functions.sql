-- Les fonctions de trigger ne doivent pas être appelables via l'API (/rest/v1/rpc).
revoke execute on function public.create_user_settings() from public, anon, authenticated;
revoke execute on function public.single_user_guard() from public, anon, authenticated;
-- storage_usage reste appelable par l'utilisateur connecté (voulu : page Réglages).
