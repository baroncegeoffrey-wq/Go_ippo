-- Correctif trouvé par le test 12_audit_30_11.sql : aucune ligne (au lieu d'une ligne à 0) pour une course invisible.
create or replace function public.member_challenge_total(p_challenge uuid, p_user uuid)
returns table (total_m integer, runs_count integer)
language sql stable security definer set search_path to 'public' as $$
  select coalesce(sum(r.distance_m), 0)::int, count(r.id)::int
  from challenges c
  join participations p on p.challenge_id = c.id and p.user_id = p_user
  left join runs r on r.user_id = p.user_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
  where c.id = p_challenge and can_see_challenge(c.id)
  group by p.user_id;
$$;
