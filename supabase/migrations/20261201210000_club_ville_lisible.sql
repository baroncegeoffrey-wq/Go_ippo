-- Audit du 01/12 : la colonne sectes.city (ajoutée le 01/12) n'avait pas de droit de lecture ni d'écriture.
-- Conséquence : select('*') sur sectes renvoyait 403, la carte des villes des clubs restait vide
-- et le capitaine ne pouvait pas changer la ville. Ajout seulement : rien ne change pour kill-km.
grant select (city) on public.sectes to authenticated;
grant update (city) on public.sectes to authenticated;

-- Audit du 01/12 : l'admin lit tous les chats (modération) mais n'est pas membre des salons.
-- Ouvrir une course faisait échouer mark_channel_read (erreur 400 dans la console). On ne fait rien au lieu d'échouer.
create or replace function public.mark_channel_read(p_channel uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not can_read_channel(p_channel) then return; end if;
  insert into channel_reads (user_id, channel_id, last_read_at) values (auth.uid(), p_channel, now())
  on conflict (user_id, channel_id) do update set last_read_at = now();
end $$;
