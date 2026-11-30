-- Secteurs (retour de Geoffrey, 30/11) : le classement d'un secteur montre TOUS ses coureurs (on fait défiler,
-- on cherche un pseudo), plus seulement le top 5. Même règle que zone_legends : 30 jours, profils publics.
-- p_district vide = classement de la ville entière (somme de ses arrondissements).
create or replace function public.zone_full_ranking(p_city text, p_district text default null)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with z as (
    select user_id, pseudo, sum(total_m)::int as total_m, sum(runs_count)::int as runs_count
    from zone_ranking
    where city = p_city and (p_district is null or district = p_district)
    group by user_id, pseudo
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'pseudo', pseudo, 'total_m', total_m,
           'runs_count', runs_count, 'rank', rk) order by rk, pseudo), '[]')
  from (select z.*, rank() over (order by total_m desc)::int as rk from z) x;
$$;
revoke all on function public.zone_full_ranking(text, text) from public, anon;
grant execute on function public.zone_full_ranking(text, text) to authenticated;
