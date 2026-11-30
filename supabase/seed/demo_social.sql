-- Données de démo (suite) : lieux des runs, profils secrets, abonnements.
select setseed(0.7);
create temp table zones (id int, city text, district text, lat float, lng float);
insert into zones values
 (1,'Paris','14e arr.',48.8262,2.3265),(2,'Paris','13e arr.',48.8283,2.3623),(3,'Paris','11e arr.',48.8590,2.3800),
 (4,'Paris','20e arr.',48.8634,2.4012),(5,'Paris','15e arr.',48.8412,2.3003),(6,'Paris','5e arr.',48.8445,2.3500),
 (7,'Paris','12e arr.',48.8350,2.4210),(8,'Paris','18e arr.',48.8925,2.3444),(9,'Montrouge','Montrouge',48.8164,2.3197),
 (10,'Gentilly','Gentilly',48.8130,2.3440),(11,'Vincennes','Vincennes',48.8473,2.4390);
create temp table home as
select u.id user_id, 1 + (row_number() over (order by p.pseudo) % 11)::int zone
from auth.users u join profiles p on p.id = u.id where u.email like '%@killkm.dev';
update runs r set city = z.city, district = z.district,
  start_lat = z.lat + (random() - .5) * .01, start_lng = z.lng + (random() - .5) * .01
from home h, lateral (select case when random() < .7 then h.zone else 1 + floor(random() * 11)::int end zid) pick
join zones z on z.id = pick.zid
where r.user_id = h.user_id and r.city is null;
update profiles set visibility = 'secret' where pseudo in ('Inès', 'Bastien', 'Aïcha');
insert into follows (follower_id, followed_id, status)
select a.id, b.id, 'accepte' from profiles a, profiles b
where (a.pseudo, b.pseudo) in (('Yanis','Karim'),('Karim','Yanis'),('Léa_Run','Yanis'),('Hugo','Yanis'),('Camille','Nassim'),
                               ('Nassim','Camille'),('Julie','Karim'),('Théo','Camille'))
on conflict do nothing;
insert into follows (follower_id, followed_id, status)
select a.id, b.id, 'en_attente' from profiles a, profiles b
where (a.pseudo, b.pseudo) in (('Karim','Inès'),('Sarah','Bastien'))
on conflict do nothing;
-- les coureurs suivent Geoffrey (admin)
insert into follows (follower_id, followed_id, status)
select a.id, g.id, 'accepte' from profiles a, (select id from profiles where role = 'admin' order by created_at limit 1) g
where a.pseudo in ('Mehdi', 'Romain', 'Yanis') on conflict do nothing;
select (select count(*) from runs where city is not null) runs_localises, (select count(*) from follows) follows;
