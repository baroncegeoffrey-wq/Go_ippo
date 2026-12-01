-- Démo du 2/12 : une sortie à venir dans « Les Moines du Fractionné » (club des comptes jury.gourou et jury.disciple),
-- avec des réponses, pour montrer l'onglet Sorties et la prochaine sortie sur l'accueil. Lancé le 01/12 (ne se duplique pas).
with s as (select id from sectes where name = 'Les Moines du Fractionné'),
cap as (select m.user_id from secte_members m join s on s.id = m.secte_id join profiles p on p.id = m.user_id where m.role = 'gourou' and p.pseudo = 'Camille'),
o as (
  insert into outings (secte_id, created_by, title, starts_at, meeting_place, city, distance_m, pace, family, notes)
  select s.id, cap.user_id, 'Footing du samedi au parc Montsouris', '2026-12-05 09:30:00+00', 'Entrée principale du parc, côté boulevard Jourdan', 'Paris', 6000, 'tranquille', true, 'On part ensemble, on rentre ensemble. Café après pour ceux qui veulent.'
  from s, cap
  where not exists (select 1 from outings x where x.secte_id = s.id and x.title = 'Footing du samedi au parc Montsouris')
  returning id
)
insert into outing_rsvps (outing_id, user_id, answer)
select o.id, m.user_id, case when row_number() over (order by p.pseudo) % 4 = 0 then 'non' else 'oui' end
from o, secte_members m join s on s.id = m.secte_id join profiles p on p.id = m.user_id
where p.pseudo not like 'Jury%'
limit 9;
