-- Comptes de test pour le rendu (un par type d'utilisateur). Créés le 30/11 sans mot de passe :
-- Geoffrey choisit le mot de passe dans Supabase > SQL Editor (voir docs/README « Comptes de test »).
--   jury.admin@killkm.dev    : rôle global admin
--   jury.gourou@killkm.dev   : gourou (co-gourou) des Moines du Fractionné, en mission divine cette semaine
--   jury.disciple@killkm.dev : disciple des Moines du Fractionné
--   jury.coureur@killkm.dev  : coureur sans secte
-- Relançable : ne crée que ce qui manque.

insert into auth.users (id, instance_id, email, raw_user_meta_data, aud, role, email_confirmed_at, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', e, jsonb_build_object('pseudo', p),
       'authenticated', 'authenticated', now(), now() - interval '20 days', now()
from (values ('jury.admin@killkm.dev', 'Jury_Admin'), ('jury.gourou@killkm.dev', 'Jury_Gourou'),
             ('jury.disciple@killkm.dev', 'Jury_Disciple'), ('jury.coureur@killkm.dev', 'Jury_Coureur')) v(e, p)
where not exists (select 1 from auth.users u where u.email = v.e);

-- identité « email » (connexion par mot de passe)
insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), null
from auth.users u
where u.email like 'jury.%@killkm.dev'
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- rôle global admin
update profiles set role = 'admin' where id = (select id from auth.users where email = 'jury.admin@killkm.dev');

-- rôles sur entité : gourou et disciple des Moines du Fractionné
insert into secte_members (secte_id, user_id, role)
select s.id, u.id, r from sectes s,
  (values ('jury.gourou@killkm.dev', 'gourou'), ('jury.disciple@killkm.dev', 'disciple')) v(e, r)
  join auth.users u on u.email = v.e
where s.name = 'Les Moines du Fractionné'
  and not exists (select 1 from secte_members m where m.user_id = u.id);

-- quelques runs ces 2 dernières semaines, pour des profils et des classements vivants
insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m, city, district)
select u.id, 'gpx', 'jury-' || u.id || '-' || d, 'com.strava', 'gpx',
       date_trunc('day', now()) - make_interval(days => d) + interval '7 hours',
       date_trunc('day', now()) - make_interval(days => d) + interval '7 hours' + make_interval(secs => 2700 + d * 60),
       2700 + d * 60, 6000 + d * 450, 'Paris', '14e arr.'
from auth.users u cross join (values (2), (5), (8), (12)) x(d)
where u.email in ('jury.gourou@killkm.dev', 'jury.disciple@killkm.dev', 'jury.coureur@killkm.dev')
on conflict do nothing;

select u.email, p.pseudo, p.role, (select s.name || ' (' || m.role || ')' from secte_members m join sectes s on s.id = m.secte_id where m.user_id = u.id) secte,
       (select count(*) from runs r where r.user_id = u.id) runs
from auth.users u join profiles p on p.id = u.id where u.email like 'jury.%@killkm.dev' order by 1;
