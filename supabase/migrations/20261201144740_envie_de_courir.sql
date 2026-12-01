-- « Envie de courir ? » (01/12, idée de Geoffrey) : n'importe qui poste où et quand il va courir,
-- les coureurs de sa ville le voient pendant 48 h et disent « je viens » d'un pouce. Sans club, sans chichi.
-- Ajouts seulement. Tout passe par des fonctions : pas d'accès direct aux tables.
create table if not exists public.run_invites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  city text not null check (length(trim(city)) between 2 and 60),
  meeting_place text not null check (length(trim(meeting_place)) between 3 and 120),
  starts_at timestamptz not null,
  distance_m int check (distance_m is null or distance_m between 1000 and 50000),
  pace text not null default 'tranquille' check (pace in ('tranquille', 'modere', 'soutenu')),
  note text check (note is null or length(note) <= 140),
  canceled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists run_invites_city_time on public.run_invites (lower(city), starts_at);
create table if not exists public.run_invite_joins (
  invite_id uuid not null references public.run_invites (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (invite_id, user_id)
);
alter table public.run_invites enable row level security;
alter table public.run_invite_joins enable row level security;
revoke all on public.run_invites, public.run_invite_joins from anon, authenticated;

-- ta ville du moment : celle du déplacement s'il est en cours, sinon ta ville
create or replace function public.my_run_city()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when away_city is not null and away_until > now() then away_city else home_city end
  from profiles where id = auth.uid();
$$;
revoke all on function public.my_run_city() from public, anon;
grant execute on function public.my_run_city() to authenticated;

create or replace function public.create_run_invite(p_place text, p_starts_at timestamptz,
  p_distance_m int default null, p_pace text default 'tranquille', p_note text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_city text := my_run_city(); v_id uuid; v_txt text := coalesce(p_place, '') || ' ' || coalesce(p_note, '');
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if v_city is null then raise exception 'Choisis d''abord ta ville dans tes réglages'; end if;
  if p_starts_at < now() - interval '5 minutes' or p_starts_at > now() + interval '48 hours' then
    raise exception 'Choisis un moment dans les 48 prochaines heures';
  end if;
  if (select count(*) from run_invites where user_id = auth.uid() and not canceled and starts_at > now()) >= 3 then
    raise exception 'Tu as déjà 3 envies de courir à venir';
  end if;
  -- comme dans le chat : pas de numéro ni d'email, un lieu public suffit
  if v_txt ~ '(\+33|0)[1-9]([ .-]?[0-9]{2}){4}' or v_txt ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then
    raise exception 'Pas de numéro ni d''email : un lieu public suffit';
  end if;
  insert into run_invites (user_id, city, meeting_place, starts_at, distance_m, pace, note)
  values (auth.uid(), v_city, trim(p_place), p_starts_at, p_distance_m, coalesce(p_pace, 'tranquille'), nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;
  insert into run_invite_joins (invite_id, user_id) values (v_id, auth.uid());
  return v_id;
end;
$$;
revoke all on function public.create_run_invite(text, timestamptz, int, text, text) from public, anon;
grant execute on function public.create_run_invite(text, timestamptz, int, text, text) to authenticated;

-- les envies de ta ville, de 30 min avant maintenant à +48 h
create or replace function public.run_invites_near()
returns table (id uuid, user_id uuid, pseudo text, city text, meeting_place text, starts_at timestamptz,
               distance_m int, pace text, note text, joiners int, joiner_names text[], i_join boolean, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select i.id, i.user_id, p.pseudo, i.city, i.meeting_place, i.starts_at, i.distance_m, i.pace, i.note,
    (select count(*) from run_invite_joins j where j.invite_id = i.id)::int,
    array(select q.pseudo from run_invite_joins j join profiles q on q.id = j.user_id where j.invite_id = i.id order by j.created_at limit 4),
    exists (select 1 from run_invite_joins j where j.invite_id = i.id and j.user_id = auth.uid()),
    i.user_id = auth.uid()
  from run_invites i join profiles p on p.id = i.user_id
  where auth.uid() is not null and not i.canceled
    and i.starts_at > now() - interval '30 minutes' and i.starts_at < now() + interval '48 hours'
    and lower(trim(i.city)) = lower(trim(coalesce(my_run_city(), '')))
  order by i.starts_at limit 30;
$$;
revoke all on function public.run_invites_near() from public, anon;
grant execute on function public.run_invites_near() to authenticated;

-- le pouce : je viens / je ne viens plus. Renvoie true si tu viens.
create or replace function public.toggle_run_invite(p_invite uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v run_invites;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into v from run_invites where id = p_invite;
  if v.id is null or v.canceled or v.starts_at < now() - interval '30 minutes' then raise exception 'Cette envie de courir est passée'; end if;
  if v.user_id = auth.uid() then raise exception 'C''est ton envie : tu y vas forcément'; end if;
  if lower(trim(v.city)) <> lower(trim(coalesce(my_run_city(), ''))) then raise exception 'Elle n''est pas dans ta ville'; end if;
  if exists (select 1 from run_invite_joins where invite_id = p_invite and user_id = auth.uid()) then
    delete from run_invite_joins where invite_id = p_invite and user_id = auth.uid();
    return false;
  end if;
  insert into run_invite_joins (invite_id, user_id) values (p_invite, auth.uid());
  return true;
end;
$$;
revoke all on function public.toggle_run_invite(uuid) from public, anon;
grant execute on function public.toggle_run_invite(uuid) to authenticated;

create or replace function public.cancel_run_invite(p_invite uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update run_invites set canceled = true where id = p_invite and user_id = auth.uid();
  if not found then raise exception 'Seul l''auteur peut annuler'; end if;
end;
$$;
revoke all on function public.cancel_run_invite(uuid) from public, anon;
grant execute on function public.cancel_run_invite(uuid) to authenticated;
