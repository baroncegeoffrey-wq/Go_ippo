-- Mission divine : liste des sectes à défier, celles de ta ville d'abord, puis les plus actives.
-- La ville d'une secte = la ville où ses membres courent le plus (90 derniers jours) ; ta ville = celle où tu cours le plus.
create or replace function sectes_for_mission()
returns table (id uuid, name text, color text, members_count int, city text, km_30d int, same_city boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with me as (
    select city from runs
    where user_id = auth.uid() and city is not null and started_at > now() - interval '90 days'
    group by city order by count(*) desc limit 1
  ),
  secte_city as (
    select distinct on (m.secte_id) m.secte_id, r.city
    from secte_members m join runs r on r.user_id = m.user_id
    where r.city is not null and r.started_at > now() - interval '90 days'
    group by m.secte_id, r.city
    order by m.secte_id, count(*) desc
  ),
  secte_km as (
    select m.secte_id, coalesce(sum(r.distance_m), 0)::int / 1000 as km
    from secte_members m left join runs r on r.user_id = m.user_id and r.started_at > now() - interval '30 days'
    group by m.secte_id
  )
  select s.id, s.name, s.color,
         (select count(*)::int from secte_members x where x.secte_id = s.id),
         sc.city, coalesce(k.km, 0),
         coalesce(sc.city = (select city from me), false)
  from sectes s
  left join secte_city sc on sc.secte_id = s.id
  left join secte_km k on k.secte_id = s.id
  where auth.uid() is not null and s.id is distinct from my_secte_id()
  order by 7 desc, 6 desc, s.name
  limit 200;
$$;

revoke execute on function sectes_for_mission() from public, anon;
grant execute on function sectes_for_mission() to authenticated;
