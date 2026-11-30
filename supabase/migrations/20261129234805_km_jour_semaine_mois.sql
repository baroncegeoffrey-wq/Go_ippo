-- Profil : km du jour, de la semaine et du mois (heure de Paris), avec les mêmes droits que les perfs.
create or replace function user_period_km(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select case when can_see_perfs(p_user) then jsonb_build_object(
    'day_m', coalesce(sum(distance_m) filter (where (started_at at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date), 0),
    'week_m', coalesce(sum(distance_m) filter (where date_trunc('week', started_at at time zone 'Europe/Paris') = date_trunc('week', now() at time zone 'Europe/Paris')), 0),
    'month_m', coalesce(sum(distance_m) filter (where date_trunc('month', started_at at time zone 'Europe/Paris') = date_trunc('month', now() at time zone 'Europe/Paris')), 0)
  ) end
  from runs
  where user_id = p_user and started_at >= now() - interval '32 days';
$$;

revoke execute on function user_period_km(uuid) from public, anon;
grant execute on function user_period_km(uuid) to authenticated;
