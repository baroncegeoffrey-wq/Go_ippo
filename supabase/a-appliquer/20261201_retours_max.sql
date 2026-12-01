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
