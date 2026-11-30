-- Sorties en vrai (version run club, 30/11) : le capitaine d'un club propose une sortie (date, lieu, allure,
-- ouverte aux familles ou non), les membres répondent oui ou non. Remplace, côté écrans, la battle royale interne.
-- Ajout seulement : rien d'existant n'est modifié.

create table public.outings (
  id uuid primary key default gen_random_uuid(),
  secte_id uuid not null references public.sectes (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(trim(title)) between 3 and 80),
  starts_at timestamptz not null,
  meeting_place text not null check (char_length(trim(meeting_place)) between 2 and 120),
  city text check (city is null or char_length(city) <= 60),
  distance_m integer check (distance_m is null or distance_m between 1000 and 42195),
  pace text not null default 'tranquille' check (pace in ('tranquille', 'modere', 'soutenu')),
  family boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 500),
  status text not null default 'prevue' check (status in ('prevue', 'annulee')),
  created_at timestamptz not null default now()
);
create index outings_club_date on public.outings (secte_id, starts_at);

create table public.outing_rsvps (
  outing_id uuid not null references public.outings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (answer in ('oui', 'non')),
  answered_at timestamptz not null default now(),
  primary key (outing_id, user_id)
);

alter table public.outings enable row level security;
alter table public.outing_rsvps enable row level security;

-- Lecture : les membres du club (et l'admin). Écriture : seulement par les fonctions ci-dessous.
create policy outings_select on public.outings for select to authenticated
  using (secte_id = my_secte_id() or is_admin());
create policy outing_rsvps_select on public.outing_rsvps for select to authenticated
  using (exists (select 1 from outings o where o.id = outing_rsvps.outing_id and (o.secte_id = my_secte_id() or is_admin())));

-- Proposer une sortie : capitaine (gourou) du club uniquement. Un message part dans le chat du club.
create or replace function public.create_outing(
  p_title text, p_starts_at timestamptz, p_meeting_place text, p_city text default null,
  p_distance_m integer default null, p_pace text default 'tranquille', p_family boolean default false, p_notes text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_club uuid := my_secte_id(); v_id uuid; v_ch uuid;
begin
  if v_club is null or not is_gourou_of(v_club) then raise exception 'Seul le capitaine du club propose une sortie'; end if;
  if p_starts_at < now() + interval '1 hour' then raise exception 'Choisis une date à venir (au moins dans une heure)'; end if;
  if p_starts_at > now() + interval '60 days' then raise exception 'Pas plus de 2 mois à l''avance'; end if;
  insert into outings (secte_id, created_by, title, starts_at, meeting_place, city, distance_m, pace, family, notes)
  values (v_club, auth.uid(), trim(p_title), p_starts_at, trim(p_meeting_place), nullif(trim(p_city), ''), p_distance_m,
          coalesce(p_pace, 'tranquille'), coalesce(p_family, false), nullif(trim(p_notes), ''))
  returning id into v_id;
  -- le capitaine vient, par défaut
  insert into outing_rsvps (outing_id, user_id, answer) values (v_id, auth.uid(), 'oui');
  v_ch := secte_channel();
  if v_ch is not null then
    insert into messages (channel_id, user_id, type, content)
    values (v_ch, auth.uid(), 'texte', 'Nouvelle sortie : ' || trim(p_title) || ', rendez-vous ' || trim(p_meeting_place)
            || '. Dis si tu viens dans l''onglet Sorties.');
  end if;
  return v_id;
end $$;

-- Répondre oui ou non : membre du club, sortie prévue et pas encore passée. On peut changer d'avis.
create or replace function public.answer_outing(p_outing_id uuid, p_answer text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_o outings;
begin
  if p_answer not in ('oui', 'non') then raise exception 'Réponse : oui ou non'; end if;
  select * into v_o from outings where id = p_outing_id;
  if v_o.id is null or v_o.secte_id is distinct from my_secte_id() then raise exception 'Sortie introuvable'; end if;
  if v_o.status <> 'prevue' then raise exception 'Cette sortie est annulée'; end if;
  if v_o.starts_at < now() then raise exception 'Cette sortie est passée'; end if;
  insert into outing_rsvps (outing_id, user_id, answer) values (p_outing_id, auth.uid(), p_answer)
  on conflict (outing_id, user_id) do update set answer = excluded.answer, answered_at = now();
end $$;

-- Annuler : capitaine du club (ou admin)
create or replace function public.cancel_outing(p_outing_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_o outings;
begin
  select * into v_o from outings where id = p_outing_id;
  if v_o.id is null then raise exception 'Sortie introuvable'; end if;
  if not (is_gourou_of(v_o.secte_id) or is_admin()) then raise exception 'Seul le capitaine annule une sortie'; end if;
  update outings set status = 'annulee' where id = p_outing_id;
end $$;

-- Les sorties de mon club : à venir, puis celles des 30 derniers jours, avec qui vient
create or replace function public.my_club_outings()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(x order by (x->>'upcoming')::boolean desc, case when (x->>'upcoming')::boolean then x->>'starts_at' end asc, x->>'starts_at' desc), '[]')
  from (
    select jsonb_build_object(
      'id', o.id, 'title', o.title, 'starts_at', o.starts_at, 'meeting_place', o.meeting_place, 'city', o.city,
      'distance_m', o.distance_m, 'pace', o.pace, 'family', o.family, 'notes', o.notes, 'status', o.status,
      'created_by', o.created_by, 'captain', (select pseudo from profiles where id = o.created_by),
      'upcoming', o.starts_at >= now(),
      'yes', coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'pseudo', p.pseudo) order by r.answered_at)
                       from outing_rsvps r join profiles p on p.id = r.user_id where r.outing_id = o.id and r.answer = 'oui'), '[]'),
      'no_count', (select count(*) from outing_rsvps r where r.outing_id = o.id and r.answer = 'non'),
      'my_answer', (select answer from outing_rsvps r where r.outing_id = o.id and r.user_id = auth.uid())
    ) as x
    from outings o
    where o.secte_id = my_secte_id() and o.starts_at > now() - interval '30 days'
  ) t;
$$;

revoke all on function public.create_outing(text, timestamptz, text, text, integer, text, boolean, text) from public, anon;
revoke all on function public.answer_outing(uuid, text) from public, anon;
revoke all on function public.cancel_outing(uuid) from public, anon;
revoke all on function public.my_club_outings() from public, anon;
grant execute on function public.create_outing(text, timestamptz, text, text, integer, text, boolean, text) to authenticated;
grant execute on function public.answer_outing(uuid, text) to authenticated;
grant execute on function public.cancel_outing(uuid) to authenticated;
grant execute on function public.my_club_outings() to authenticated;
