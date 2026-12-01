-- 01/12 : devises des clubs de démo adoucies pour Go Ippo (base partagée : l'ancienne démo kill-km les affiche aussi).
update sectes set description = case name
  when 'Clan Clan Qlan' then 'Du run et des copains.'
  when 'La Meute de Montsouris' then 'On part ensemble, on rentre ensemble.'
  when 'Les Fils du Bitume' then 'La ville est notre piste, chacun à son rythme.'
  else description end
where name in ('Clan Clan Qlan','La Meute de Montsouris','Les Fils du Bitume');
