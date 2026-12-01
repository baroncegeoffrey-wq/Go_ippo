-- Go Ippo, 01/12 (version 20261201004023) : ce que les coureurs réclament ailleurs.
-- 1. Sorties « débutants » ou « entre femmes » (choix du capitaine, sur l'honneur)
-- 2. « Couru ensemble » : après une sortie, combien de présents ont vraiment couru à ce moment-là
-- 3. L'objectif commun du club pour le mois (une jauge, pas un classement)

alter table public.outings add column if not exists audience text not null default 'tous'
  check (audience in ('tous', 'debutants', 'femmes'));

drop function if exists public.create_outing(text, timestamptz, text, text, integer, text, boolean, text);
create or replace function public.create_outing(p_title text, p_starts_at timestamptz, p_meeting_place text, p_city text default null,
  p_distance_m integer default null, p_pace text default 'tranquille', p_family boolean default false, p_notes text default null,
  p_audience text default 'tous')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $function$
declare v_club uuid := my_secte_id(); v_id uuid; v_ch uuid;
begin
  if v_club is null or not is_gourou_of(v_club) then raise exception 'Seul le capitaine du club propose une sortie'; end if;
  if p_starts_at < now() + interval '1 hour' then raise exception 'Choisis une date à venir (au moins dans une heure)'; end if;
  if p_starts_at > now() + interval '60 days' then raise exception 'Pas plus de 2 mois à l''avance'; end if;
  insert into outings (secte_id, created_by, title, starts_at, meeting_place, city, distance_m, pace, family, notes, audience)
  values (v_club, auth.uid(), trim(p_title), p_starts_at, trim(p_meeting_place), nullif(trim(p_city), ''), p_distance_m,
          coalesce(p_pace, 'tranquille'), coalesce(p_family, false), nullif(trim(p_notes), ''), coalesce(p_audience, 'tous'))
  returning id into v_id;
  insert into outing_rsvps (outing_id, user_id, answer) values (v_id, auth.uid(), 'oui');
  v_ch := secte_channel();
  if v_ch is not null then
    insert into messages (channel_id, user_id, type, content)
    values (v_ch, auth.uid(), 'texte', 'Nouvelle sortie : ' || trim(p_title) || ', rendez-vous ' || trim(p_meeting_place)
            || '. Dis si tu viens dans l''onglet Sorties.');
  end if;
  return v_id;
end $function$;

-- « couru ensemble » = a dit oui ET a un run qui démarre entre 30 min avant et 2 h après l'heure de la sortie
create or replace function public.my_club_outings()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $function$
  select coalesce(jsonb_agg(x order by (x->>'upcoming')::boolean desc, case when (x->>'upcoming')::boolean then x->>'starts_at' end asc, x->>'starts_at' desc), '[]')
  from (
    select jsonb_build_object(
      'id', o.id, 'title', o.title, 'starts_at', o.starts_at, 'meeting_place', o.meeting_place, 'city', o.city,
      'distance_m', o.distance_m, 'pace', o.pace, 'family', o.family, 'notes', o.notes, 'status', o.status, 'audience', o.audience,
      'created_by', o.created_by, 'captain', (select pseudo from profiles where id = o.created_by),
      'upcoming', o.starts_at >= now(),
      'yes', coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'pseudo', p.pseudo) order by r.answered_at)
                       from outing_rsvps r join profiles p on p.id = r.user_id where r.outing_id = o.id and r.answer = 'oui'), '[]'),
      'no_count', (select count(*) from outing_rsvps r where r.outing_id = o.id and r.answer = 'non'),
      'my_answer', (select answer from outing_rsvps r where r.outing_id = o.id and r.user_id = auth.uid()),
      'ran_together', case when o.starts_at < now() then (select count(distinct r.user_id) from outing_rsvps r
                        join runs x on x.user_id = r.user_id and x.started_at between o.starts_at - interval '30 minutes' and o.starts_at + interval '2 hours'
                        where r.outing_id = o.id and r.answer = 'oui') end
    ) as x
    from outings o
    where o.secte_id = my_secte_id() and o.starts_at > now() - interval '30 days'
  ) t;
$function$;

-- objectif commun du mois (heure de Paris), fixé par un capitaine ; tous les membres voient la jauge
create table if not exists public.club_goals (
  secte_id uuid not null references public.sectes(id) on delete cascade,
  month date not null,
  target_m integer not null check (target_m between 10000 and 10000000),
  set_by uuid references public.profiles(id) on delete set null,
  primary key (secte_id, month)
);
alter table public.club_goals enable row level security;
create policy club_goals_select on public.club_goals for select to authenticated using (secte_id = my_secte_id() or is_admin());

create or replace function public.set_club_goal(p_target_km integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_club uuid := my_secte_id(); v_month date := date_trunc('month', now() at time zone 'Europe/Paris')::date;
begin
  if v_club is null or not is_gourou_of(v_club) then raise exception 'Seul un capitaine fixe l''objectif'; end if;
  if p_target_km is null or p_target_km < 10 or p_target_km > 10000 then raise exception 'Choisis un objectif entre 10 et 10 000 km'; end if;
  insert into club_goals (secte_id, month, target_m, set_by) values (v_club, v_month, p_target_km * 1000, auth.uid())
  on conflict (secte_id, month) do update set target_m = excluded.target_m, set_by = excluded.set_by;
end $$;

-- sans objectif fixé, on en propose un : 20 km par membre
create or replace function public.my_club_goal()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with c as (select my_secte_id() as id, date_trunc('month', now() at time zone 'Europe/Paris')::date as month)
  select case when c.id is null then null else jsonb_build_object(
    'month', c.month,
    'target_m', coalesce((select target_m from club_goals g where g.secte_id = c.id and g.month = c.month),
                         greatest(1, (select count(*) from secte_members where secte_id = c.id)) * 20000),
    'is_set', exists (select 1 from club_goals g where g.secte_id = c.id and g.month = c.month),
    'done_m', (select coalesce(sum(r.distance_m), 0) from runs r join secte_members m on m.user_id = r.user_id and m.secte_id = c.id
               where (r.started_at at time zone 'Europe/Paris')::date >= c.month),
    'days_left', (c.month + interval '1 month')::date - (now() at time zone 'Europe/Paris')::date
  ) end from c;
$$;

revoke all on function public.create_outing(text, timestamptz, text, text, integer, text, boolean, text, text), public.set_club_goal(integer), public.my_club_goal() from public, anon;
grant execute on function public.create_outing(text, timestamptz, text, text, integer, text, boolean, text, text), public.set_club_goal(integer), public.my_club_goal() to authenticated;
revoke all on public.club_goals from anon;
revoke insert, update, delete on public.club_goals from authenticated;
