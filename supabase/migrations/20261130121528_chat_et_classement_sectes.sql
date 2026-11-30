-- Retour de Geoffrey (30/11) : un chat dans la secte (sans course), et un classement des sectes
-- (km et victoires, dans ta ville et dans toute la France).

-- 1. Chat de secte : un canal par secte, sans course. Seuls les membres le lisent et y écrivent.
alter table public.channels alter column challenge_id drop not null;
alter table public.channels add column if not exists secte_id uuid references public.sectes (id) on delete cascade;
alter table public.channels drop constraint if exists channels_type_check;
alter table public.channels drop constraint if exists channels_check;
alter table public.channels add constraint channels_type_check check (type in ('general', 'team', 'secte'));
alter table public.channels add constraint channels_shape_check check (
  (type = 'general' and team_id is null and challenge_id is not null and secte_id is null) or
  (type = 'team' and team_id is not null and challenge_id is not null and secte_id is null) or
  (type = 'secte' and secte_id is not null and challenge_id is null and team_id is null));
create unique index if not exists channels_one_per_secte on public.channels (secte_id) where type = 'secte';

create or replace function public.can_read_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from channels ch join participations p on p.challenge_id = ch.challenge_id and p.user_id = auth.uid()
    where ch.id = p_channel and (ch.type = 'general' or ch.team_id = p.team_id)
  ) or exists (
    select 1 from channels ch where ch.id = p_channel and ch.type = 'secte' and ch.secte_id = my_secte_id()
  );
$$;

-- Renvoie le canal de ta secte (le crée la première fois). Rien si tu n'as pas de secte.
create or replace function public.secte_channel()
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_secte uuid := my_secte_id(); v_id uuid;
begin
  if v_secte is null then return null; end if;
  select id into v_id from channels where type = 'secte' and secte_id = v_secte;
  if v_id is null then
    insert into channels (type, secte_id) values ('secte', v_secte)
    on conflict (secte_id) where type = 'secte' do nothing returning id into v_id;
    if v_id is null then select id into v_id from channels where type = 'secte' and secte_id = v_secte; end if;
  end if;
  return v_id;
end $$;
revoke all on function public.secte_channel() from public, anon;
grant execute on function public.secte_channel() to authenticated;

-- 2. Classement des sectes.
-- km_30d : km des membres actuels sur 30 jours. wins : missions divines gagnées (plus de km que l'adversaire, terminées).
-- city : la ville où ses membres courent le plus (90 jours), comme pour choisir un adversaire.
create or replace function public.secte_ranking()
returns table (id uuid, name text, color text, city text, members_count int, km_30d int, wins int, missions int, is_mine boolean, my_city text)
language sql stable security definer set search_path to 'public' as $$
  with me as (
    select coalesce(
      (select r.city from secte_members m join runs r on r.user_id = m.user_id
       where m.secte_id = my_secte_id() and r.city is not null and r.started_at > now() - interval '90 days'
       group by r.city order by count(*) desc limit 1),
      (select city from runs where user_id = auth.uid() and city is not null and started_at > now() - interval '90 days'
       group by city order by count(*) desc limit 1)) as city
  ),
  secte_city as (
    select distinct on (m.secte_id) m.secte_id, r.city
    from secte_members m join runs r on r.user_id = m.user_id
    where r.city is not null and r.started_at > now() - interval '90 days'
    group by m.secte_id, r.city order by m.secte_id, count(*) desc
  ),
  secte_km as (
    select m.secte_id, (coalesce(sum(r.distance_m), 0) / 1000)::int as km
    from secte_members m left join runs r on r.user_id = m.user_id and r.started_at > now() - interval '30 days'
    group by m.secte_id
  ),
  team_km as (
    select c.id as cid, t.secte_id, coalesce(sum(r.distance_m), 0) as m
    from challenges c join teams t on t.challenge_id = c.id
    left join participations p on p.team_id = t.id
    left join runs r on r.user_id = p.user_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
    where c.mode = 'mission_divine' and c.status = 'termine' and t.secte_id is not null
    group by c.id, t.secte_id
  ),
  ranked as (select tk.*, rank() over (partition by cid order by m desc) as rk, count(*) over (partition by cid) as n from team_km tk),
  results as (
    select secte_id, count(*) filter (where rk = 1 and m > 0 and n > 1
      and not exists (select 1 from ranked r2 where r2.cid = ranked.cid and r2.rk = 1 and r2.secte_id <> ranked.secte_id)) as wins,
      count(*) as missions
    from ranked group by secte_id
  )
  select s.id, s.name, s.color, sc.city,
         (select count(*)::int from secte_members x where x.secte_id = s.id),
         coalesce(k.km, 0), coalesce(res.wins, 0)::int, coalesce(res.missions, 0)::int,
         s.id = my_secte_id(), (select city from me)
  from sectes s
  left join secte_city sc on sc.secte_id = s.id
  left join secte_km k on k.secte_id = s.id
  left join results res on res.secte_id = s.id
  where auth.uid() is not null
  order by 6 desc, 7 desc, s.name
  limit 500;
$$;
revoke all on function public.secte_ranking() from public, anon;
grant execute on function public.secte_ranking() to authenticated;
