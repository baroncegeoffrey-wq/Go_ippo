-- 1) Jusqu'à 3 gourous par secte (co-fondateurs d'un run club).
drop index if exists one_gourou_per_secte;

create or replace function check_gourou_limit() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.role = 'gourou' and (select count(*) from secte_members
      where secte_id = new.secte_id and role = 'gourou' and user_id <> new.user_id) >= 3 then
    raise exception 'Une secte a 3 gourous maximum';
  end if;
  return new;
end;
$$;
drop trigger if exists gourou_limit on secte_members;
create trigger gourou_limit before insert or update of role on secte_members
  for each row execute function check_gourou_limit();

-- Nommer un disciple gourou, ou rendre un gourou disciple (il doit en rester au moins un).
create or replace function set_gourou(p_user_id uuid, p_gourou boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_secte uuid := my_secte_id();
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  if not exists (select 1 from secte_members where secte_id = v_secte and user_id = p_user_id) then
    raise exception 'Ce joueur n''est pas dans ta secte';
  end if;
  if not p_gourou and (select count(*) from secte_members where secte_id = v_secte and role = 'gourou') <= 1 then
    raise exception 'Il faut au moins un gourou';
  end if;
  update secte_members set role = case when p_gourou then 'gourou' else 'disciple' end
  where secte_id = v_secte and user_id = p_user_id;
end;
$$;
revoke execute on function set_gourou(uuid, boolean) from public, anon;
grant execute on function set_gourou(uuid, boolean) to authenticated;

-- Un gourou peut partir s'il reste un autre gourou.
create or replace function leave_secte() returns void
language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id();
begin
  if exists (select 1 from secte_members where user_id = auth.uid() and role = 'gourou')
     and (select count(*) from secte_members where secte_id = v_secte and role = 'gourou') <= 1 then
    raise exception 'Nomme un autre gourou ou dissous la secte avant de partir';
  end if;
  delete from secte_members where user_id = auth.uid();
end;
$$;

-- La liste des sectes affiche tous les gourous.
create or replace function search_sectes(p_query text default '')
returns table(id uuid, name text, description text, logo_url text, color text, members_count integer, gourou_pseudo text, my_request text)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.description, s.logo_url, s.color,
         (select count(*)::int from secte_members m where m.secte_id = s.id),
         (select string_agg(p.pseudo, ', ' order by p.pseudo) from secte_members m join profiles p on p.id = m.user_id
           where m.secte_id = s.id and m.role = 'gourou'),
         (select r.status from secte_join_requests r where r.secte_id = s.id and r.user_id = auth.uid()
           order by r.created_at desc limit 1)
  from sectes s
  where s.name ilike '%' || coalesce(trim(p_query), '') || '%'
  order by s.name limit 30;
$$;

-- 2) Profil : total, jours du mois en cours, mois de l'année (heure de Paris).
create or replace function user_period_km(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with r as (
    select distance_m, (started_at at time zone 'Europe/Paris') as t from runs where user_id = p_user
  ), n as (select (now() at time zone 'Europe/Paris') as t)
  select case when can_see_perfs(p_user) then jsonb_build_object(
    'day_m', (select coalesce(sum(distance_m), 0) from r, n where r.t::date = n.t::date),
    'week_m', (select coalesce(sum(distance_m), 0) from r, n where date_trunc('week', r.t) = date_trunc('week', n.t)),
    'month_m', (select coalesce(sum(distance_m), 0) from r, n where date_trunc('month', r.t) = date_trunc('month', n.t)),
    'total_m', (select coalesce(sum(distance_m), 0) from r),
    'month_days', (select jsonb_agg(coalesce((select sum(distance_m) from r where r.t::date = d::date), 0) order by d)
                   from n, generate_series(date_trunc('month', n.t), date_trunc('month', n.t) + interval '1 month' - interval '1 day', interval '1 day') d),
    'year_months', (select jsonb_agg(coalesce((select sum(distance_m) from r where date_trunc('month', r.t) = d), 0) order by d)
                    from n, generate_series(date_trunc('year', n.t), date_trunc('year', n.t) + interval '11 months', interval '1 month') d)
  ) end;
$$;
