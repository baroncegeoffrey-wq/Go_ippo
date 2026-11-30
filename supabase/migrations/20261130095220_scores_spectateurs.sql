-- Scores visibles par les spectateurs (audit du 30/11).
-- Bug : les vues team_scores / member_scores lisent la table runs avec les droits de celui qui regarde.
-- Or on ne voit les runs d'un autre que si on partage une course avec lui : un spectateur voyait donc
-- « Les Comètes remportent la course avec 0,0 km ». Les totaux passent maintenant par une fonction qui
-- ne renvoie QUE des sommes, et seulement pour une course que l'on a le droit de voir.
-- Bonus : les missions divines deviennent visibles par tous (score et équipes ; les chats restent aux participants).

create or replace function public.can_see_challenge(p_challenge uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from challenges c
    where c.id = p_challenge
      and (c.mode in ('ouverte', 'mission_divine')
           or (c.mode = 'battle_royale' and c.secte_id = my_secte_id())
           or is_participant(c.id)
           or is_admin())
  );
$$;

-- Total d'un participant pendant une course. Rien si la course n'est pas visible ou si ce n'est pas un participant.
create or replace function public.member_challenge_total(p_challenge uuid, p_user uuid)
returns table (total_m integer, runs_count integer)
language sql stable security definer set search_path to 'public' as $$
  select coalesce(sum(r.distance_m), 0)::int, count(r.id)::int
  from challenges c
  join participations p on p.challenge_id = c.id and p.user_id = p_user
  left join runs r on r.user_id = p.user_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
  where c.id = p_challenge and can_see_challenge(c.id);
$$;
revoke all on function public.member_challenge_total(uuid, uuid) from public, anon;
grant execute on function public.member_challenge_total(uuid, uuid) to authenticated;

create or replace view public.member_scores with (security_invoker = true) as
select c.id as challenge_id, p.team_id, p.user_id, pr.pseudo, pr.avatar_url,
       coalesce(m.total_m, 0)::integer as total_m, coalesce(m.runs_count, 0)::integer as runs_count
from participations p
join challenges c on c.id = p.challenge_id
join profiles pr on pr.id = p.user_id
left join lateral member_challenge_total(c.id, p.user_id) m on true;

create or replace view public.team_scores with (security_invoker = true) as
select c.id as challenge_id, t.id as team_id, t.name as team_name, t.color as team_color, t.secte_id,
       coalesce(sum(m.total_m), 0)::integer as total_m,
       (rank() over (partition by c.id order by coalesce(sum(m.total_m), 0) desc))::integer as rank
from teams t
join challenges c on c.id = t.challenge_id
left join participations p on p.team_id = t.id
left join lateral member_challenge_total(c.id, p.user_id) m on true
group by c.id, t.id;
