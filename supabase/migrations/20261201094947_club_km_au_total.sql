-- Onglet Membres (01/12) : « km depuis la création » était plus petit que « km en 30 jours » pour un club récent.
-- On affiche à la place les km au total des membres actuels (tous leurs runs), comme sur la page profil.
create or replace function public.club_alltime_km()
returns table(secte_id uuid, total_m bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select sm.secte_id, coalesce(sum(r.distance_m), 0)::bigint
  from secte_members sm left join runs r on r.user_id = sm.user_id
  where auth.uid() is not null
  group by sm.secte_id;
$$;
revoke all on function public.club_alltime_km() from public, anon;
grant execute on function public.club_alltime_km() to authenticated;
