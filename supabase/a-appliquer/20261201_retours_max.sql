-- Retours de Max (01/12) : PAS ENCORE APPLIQUÉ dans Supabase.
-- Préparé de nuit par Claude, à relire par Geoffrey avant de l'appliquer (apply_migration ou SQL Editor),
-- puis à ranger dans supabase/migrations/ avec la version donnée par Supabase.
-- Ajouts seulement : aucune table ni fonction existante n'est supprimée ou renommée (base partagée avec kill-km).
-- L'appli fonctionne SANS ce fichier : les écrans qui s'en servent se cachent tout seuls tant qu'il n'est pas appliqué.
-- Test : supabase/a-appliquer/19_retours_max_test.sql

-- =========================================================
-- 1. Stats des membres de mon club (onglet Membres)
--    km sur 30 jours et date du dernier run, jamais l'allure ni le lieu.
-- =========================================================
create or replace function public.club_member_stats()
returns table (user_id uuid, pseudo text, role text, km30_m bigint, runs30 int, last_run_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select sm.user_id, pr.pseudo, sm.role,
    coalesce(sum(r.distance_m) filter (where r.started_at > now() - interval '30 days'), 0)::bigint,
    (count(r.id) filter (where r.started_at > now() - interval '30 days'))::int,
    max(r.started_at)
  from secte_members sm
  join profiles pr on pr.id = sm.user_id
  left join runs r on r.user_id = sm.user_id
  where sm.secte_id = my_secte_id()
  group by sm.user_id, pr.pseudo, sm.role;
$$;
revoke all on function public.club_member_stats() from public, anon;
grant execute on function public.club_member_stats() to authenticated;

-- =========================================================
-- 2. Demandes d'entrée : refusées toutes seules au bout de 7 jours sans réponse
--    (sinon un joueur peut attendre indéfiniment un club inactif)
-- =========================================================
create or replace function public.expire_join_requests()
returns int language sql security definer set search_path = public, pg_temp as $$
  with x as (
    update secte_join_requests set status = 'refusee', answered_at = now()
    where status = 'en_attente' and created_at < now() - interval '7 days'
    returning 1
  ) select count(*)::int from x;
$$;
revoke all on function public.expire_join_requests() from public, anon, authenticated;

-- une fois par jour à 4h (UTC), en plus de la tâche de chaque minute qui existe déjà
select cron.schedule('go-ippo-expire-requests', '0 4 * * *', $$ select public.expire_join_requests(); $$);

-- =========================================================
-- 3. Ville de rattachement (onboarding) : choisie à la main, pas d'adresse ni de GPS
--    Colonne facultative : la version kill-km l'ignore.
-- =========================================================
alter table public.profiles add column if not exists home_city text check (home_city is null or length(trim(home_city)) between 2 and 60);
alter table public.profiles add column if not exists home_district text check (home_district is null or length(trim(home_district)) between 1 and 40);

create or replace function public.set_home_city(p_city text, p_district text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_city is null or length(trim(p_city)) < 2 then raise exception 'Choisis ta ville'; end if;
  update profiles set home_city = initcap(trim(p_city)), home_district = nullif(trim(coalesce(p_district, '')), '')
  where id = auth.uid();
end;
$$;
revoke all on function public.set_home_city(text, text) from public, anon;
grant execute on function public.set_home_city(text, text) to authenticated;

-- =========================================================
-- 4. RGPD : supprimer son compte
--    Tout ce qui est à moi part en cascade (profil, runs, réponses, bravos, demandes).
--    Mes messages restent mais deviennent anonymes (user_id -> null, déjà prévu par la table).
--    Capitaine seul d'un club avec des membres : il doit d'abord nommer un autre capitaine.
--    Capitaine seul dans son club : le club est dissous avec lui.
-- =========================================================
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_secte uuid := my_secte_id(); v_role text; v_caps int; v_members int;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if v_secte is not null then
    select role into v_role from secte_members where user_id = auth.uid();
    select count(*) filter (where role = 'gourou'), count(*) into v_caps, v_members from secte_members where secte_id = v_secte;
    if v_role = 'gourou' and v_caps = 1 and v_members > 1 then
      raise exception 'Nomme d''abord un autre capitaine de ton club, puis supprime ton compte';
    end if;
    if v_members = 1 then perform dissolve_secte(v_secte); end if;
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- =========================================================
-- 5. La ville que représente un club (choisie par le capitaine)
--    Avant : devinée depuis les runs des membres (secte_ranking). La devinette reste en secours.
--    Le capitaine la change avec un simple update (la policy sectes_update existe déjà).
-- =========================================================
alter table public.sectes add column if not exists city text check (city is null or length(trim(city)) between 2 and 60);

-- =========================================================
-- 6. La ville d'une course ouverte (celle du créateur par défaut)
-- =========================================================
alter table public.challenges add column if not exists city text check (city is null or length(trim(city)) between 2 and 60);

create or replace function public.set_challenge_city(p_challenge_id uuid, p_city text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from challenges where id = p_challenge_id and created_by = auth.uid() and status = 'inscriptions') then
    raise exception 'Seul le créateur change la ville, avant le départ';
  end if;
  update challenges set city = nullif(initcap(trim(coalesce(p_city, ''))), '') where id = p_challenge_id;
end;
$$;
revoke all on function public.set_challenge_city(uuid, text) from public, anon;
grant execute on function public.set_challenge_city(uuid, text) to authenticated;

-- =========================================================
-- 7. Mode « En déplacement » : une autre ville le temps d'un séjour (14 jours max)
--    Ne change rien aux km : ils comptent toujours pour ton club, et pour le quartier où le run démarre.
--    Sert à te montrer les clubs, sorties et courses de l'endroit où tu es.
-- =========================================================
alter table public.profiles add column if not exists away_city text check (away_city is null or length(trim(away_city)) between 2 and 60);
alter table public.profiles add column if not exists away_until timestamptz;

create or replace function public.set_away_city(p_city text, p_days int default 7)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_city is null or length(trim(p_city)) < 2 then
    update profiles set away_city = null, away_until = null where id = auth.uid(); -- retour à la maison
    return;
  end if;
  if p_days not between 1 and 14 then raise exception 'Entre 1 et 14 jours'; end if;
  update profiles set away_city = initcap(trim(p_city)), away_until = now() + make_interval(days => p_days)
  where id = auth.uid();
end;
$$;
revoke all on function public.set_away_city(text, int) from public, anon;
grant execute on function public.set_away_city(text, int) to authenticated;

-- =========================================================
-- 8. Chat V1 : signaler un message, filtrer les mots
--    Bloqué : numéros de téléphone et emails (on ne se donne pas ses coordonnées dans un chat ouvert),
--    et les mots de niveau « bloque ». Masqué avec des astérisques : les mots de niveau « masque ».
--    Vaut aussi pour les chats de kill-km (même table messages).
-- =========================================================
create table if not exists public.chat_words (
  word text primary key check (word = lower(word)),
  level text not null check (level in ('bloque', 'masque'))
);
alter table public.chat_words enable row level security;
create policy chat_words_admin on public.chat_words for all to authenticated using (is_admin()) with check (is_admin());
insert into public.chat_words (word, level) values
  ('merde', 'masque'), ('putain', 'masque'), ('connard', 'masque'), ('connasse', 'masque'), ('con', 'masque'),
  ('salope', 'bloque'), ('pute', 'bloque'), ('enculé', 'bloque'), ('nique', 'bloque'), ('pd', 'bloque')
on conflict (word) do nothing;

create or replace function public.filter_message()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare w record;
begin
  if new.type <> 'texte' or new.content is null or new.user_id is null then return new; end if;
  if new.content ~ '(\+33|0)[1-9]([ .-]?[0-9]{2}){4}' or new.content ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then
    raise exception 'Pas de numéro ni d''email dans le chat : échangez-les en privé, une fois que vous vous connaissez';
  end if;
  for w in select word, level from chat_words loop
    if new.content ~* ('(^|[^[:alpha:]])' || w.word || '([^[:alpha:]]|$)') then
      if w.level = 'bloque' then raise exception 'Message refusé : on reste bienveillant ici'; end if;
      new.content := regexp_replace(new.content, '(^|[^[:alpha:]])' || w.word || '([^[:alpha:]]|$)',
        '\1' || left(w.word, 1) || repeat('*', greatest(length(w.word) - 1, 1)) || '\2', 'gi');
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists messages_filter on public.messages; -- trigger nouveau, aucun existant de ce nom
create trigger messages_filter before insert on public.messages for each row execute function public.filter_message();

create table if not exists public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text check (reason is null or length(reason) <= 300),
  status text not null default 'ouvert' check (status in ('ouvert', 'traite')),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
alter table public.message_reports enable row level security;
create policy reports_admin_read on public.message_reports for select to authenticated using (is_admin());
create policy reports_admin_update on public.message_reports for update to authenticated using (is_admin());

create or replace function public.report_message(p_message_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_channel uuid;
begin
  select channel_id into v_channel from messages where id = p_message_id;
  if v_channel is null or not can_read_channel(v_channel) then raise exception 'Message introuvable'; end if;
  insert into message_reports (message_id, reporter_id, reason) values (p_message_id, auth.uid(), left(p_reason, 300))
  on conflict (message_id, reporter_id) do nothing;
end;
$$;
revoke all on function public.report_message(uuid, text) from public, anon;
grant execute on function public.report_message(uuid, text) to authenticated;

-- =========================================================
-- 9. Sorties ouvertes aux coureurs de passage (mode « En déplacement »)
--    Par défaut une sortie reste réservée au club. Le capitaine peut l'ouvrir : elle apparaît alors pour
--    les coureurs en déplacement dans la ville (titre, date, lieu de rendez-vous, nombre d'inscrits, jamais les noms).
-- =========================================================
alter table public.outings add column if not exists open_to_guests boolean not null default false;

create or replace function public.set_outing_open(p_outing_id uuid, p_open boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_club uuid;
begin
  select secte_id into v_club from outings where id = p_outing_id;
  if v_club is null or not (is_gourou_of(v_club) or is_admin()) then raise exception 'Réservé au capitaine'; end if;
  update outings set open_to_guests = coalesce(p_open, false) where id = p_outing_id;
end;
$$;
revoke all on function public.set_outing_open(uuid, boolean) from public, anon;
grant execute on function public.set_outing_open(uuid, boolean) to authenticated;

create or replace function public.city_outings(p_city text)
returns table (id uuid, title text, starts_at timestamptz, meeting_place text, city text, distance_m int, pace text,
               club_id uuid, club_name text, yes_count int, i_come boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.id, o.title, o.starts_at, o.meeting_place, coalesce(o.city, s.city), o.distance_m, o.pace, s.id, s.name,
    (select count(*) from outing_rsvps r where r.outing_id = o.id and r.answer = 'oui')::int,
    exists (select 1 from outing_rsvps r where r.outing_id = o.id and r.user_id = auth.uid() and r.answer = 'oui')
  from outings o join sectes s on s.id = o.secte_id
  where o.open_to_guests and o.status = 'prevue' and o.starts_at > now()
    and o.secte_id is distinct from my_secte_id()
    and lower(trim(coalesce(o.city, s.city, ''))) = lower(trim(coalesce(p_city, '')))
  order by o.starts_at limit 20;
$$;
revoke all on function public.city_outings(text) from public, anon;
grant execute on function public.city_outings(text) to authenticated;

-- Un coureur de passage dit « Je viens » à une sortie ouverte (sans entrer dans le club)
create or replace function public.answer_guest_outing(p_outing_id uuid, p_answer text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_o outings;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_answer not in ('oui', 'non') then raise exception 'Réponse inconnue'; end if;
  select * into v_o from outings where id = p_outing_id;
  if v_o.id is null or not v_o.open_to_guests or v_o.status <> 'prevue' then raise exception 'Sortie introuvable'; end if;
  if v_o.starts_at < now() then raise exception 'Cette sortie est passée'; end if;
  insert into outing_rsvps (outing_id, user_id, answer) values (p_outing_id, auth.uid(), p_answer)
  on conflict (outing_id, user_id) do update set answer = excluded.answer, answered_at = now();
end;
$$;
revoke all on function public.answer_guest_outing(uuid, text) from public, anon;
grant execute on function public.answer_guest_outing(uuid, text) to authenticated;

-- L'admin peut supprimer un message signalé (aucune policy de suppression n'existait sur messages)
create policy messages_admin_delete on public.messages for delete to authenticated using (is_admin());
