-- Les colonnes home_city / sectes.city sont neuves (01/12) : les comptes existants n'avaient pas de ville.
-- On remplit seulement les vides, à partir des runs (la ville où on court le plus), sans rien écraser.
update sectes s set city = x.city from (
  select distinct on (m.secte_id) m.secte_id, r.city
  from secte_members m join runs r on r.user_id = m.user_id
  where r.city is not null
  group by m.secte_id, r.city order by m.secte_id, count(*) desc
) x where x.secte_id = s.id and s.city is null;

update profiles p set home_city = x.city from (
  select distinct on (user_id) user_id, city from runs where city is not null
  group by user_id, city order by user_id, count(*) desc
) x where x.user_id = p.id and p.home_city is null;

-- pas de run : la ville du club
update profiles p set home_city = s.city
from secte_members m join sectes s on s.id = m.secte_id
where m.user_id = p.id and p.home_city is null and s.city is not null;
