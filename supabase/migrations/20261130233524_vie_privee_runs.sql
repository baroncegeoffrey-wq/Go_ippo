-- Vie privée des runs (relecture du 30/11) : le point de départ exact, la durée (donc l'allure) et l'identifiant
-- externe ne se lisent plus par l'API, même pour les coureurs d'une même course. L'appli ne lit jamais la table
-- `runs` directement (tout passe par des fonctions), donc rien ne casse, ni ici ni dans la version kill-km.
revoke select on public.runs from authenticated, anon;
grant select (id, user_id, source, data_origin, recording_method, started_at, ended_at, distance_m, created_at, proof_url, city, district)
  on public.runs to authenticated;

-- Profil d'un autre coureur : ses km oui, son allure non (« les km comptent, l'allure jamais »)
create or replace function public.get_profile(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare v_p profiles; v_see boolean; v_follow text; v_secte jsonb; v_me boolean;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into v_p from profiles where id = p_user;
  if v_p.id is null then raise exception 'Coureur introuvable'; end if;
  v_see := can_see_perfs(p_user);
  v_me := p_user = auth.uid();
  select status into v_follow from follows where follower_id = auth.uid() and followed_id = p_user;
  select jsonb_build_object('id', s.id, 'name', s.name, 'color', s.color, 'role', m.role) into v_secte
  from secte_members m join sectes s on s.id = m.secte_id where m.user_id = p_user;
  return jsonb_build_object(
    'id', v_p.id, 'pseudo', v_p.pseudo, 'avatar_url', v_p.avatar_url, 'visibility', v_p.visibility,
    'is_me', v_me, 'can_see', v_see, 'follow_status', v_follow, 'secte', v_secte,
    'followers_count', (select count(*) from follows where followed_id = p_user and status = 'accepte'),
    'following_count', (select count(*) from follows where follower_id = p_user and status = 'accepte'),
    'titles', case when v_see then user_titles(p_user) else '[]'::jsonb end,
    'dashboard', case when v_me then user_dashboard(p_user)
                      when v_see then user_dashboard(p_user) - 'avg_pace_s' - 'best_pace_s' end,
    'runs', case when v_see then (select coalesce(jsonb_agg(jsonb_build_object('started_at', started_at, 'distance_m', distance_m,
              'duration_s', case when v_me then duration_s end, 'source', source, 'city', city, 'district', district) order by started_at desc), '[]')
              from (select * from runs where user_id = p_user order by started_at desc limit 12) r) end);
end;
$function$;
