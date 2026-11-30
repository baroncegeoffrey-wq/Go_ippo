-- Version web : runs ajoutés par fichier GPX ou par capture d'écran (preuve visible de l'équipe)

alter table public.runs drop constraint runs_source_check;
alter table public.runs add constraint runs_source_check
  check (source in ('health_connect', 'apple_health', 'gpx', 'capture', 'manual_demo'));
alter table public.runs add column proof_url text;

insert into storage.buckets (id, name, public) values ('run-proofs', 'run-proofs', true)
on conflict (id) do nothing;

-- Chemin : {user_id}/{fichier}. Chacun dépose dans son dossier.
create policy run_proofs_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'run-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.sync_runs(p_runs jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_run jsonb; v_inserted int := 0; v_skipped int := 0;
  v_start timestamptz; v_end timestamptz; v_dist int; v_src text;
  v_overlap runs; v_pseudo text; ch record;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  select pseudo into v_pseudo from profiles where id = v_uid;

  for v_run in select * from jsonb_array_elements(p_runs) loop
    v_src := v_run ->> 'source';
    v_start := (v_run ->> 'started_at')::timestamptz;
    v_end := (v_run ->> 'ended_at')::timestamptz;
    v_dist := (v_run ->> 'distance_m')::int;

    -- Health Connect : les séances saisies à la main ne comptent pas
    if v_src in ('health_connect', 'apple_health') and coalesce(v_run ->> 'recording_method', '') = 'manual' then
      v_skipped := v_skipped + 1; continue;
    end if;
    if v_src = 'manual_demo' and not is_admin() then v_skipped := v_skipped + 1; continue; end if;
    if v_src = 'capture' and coalesce(v_run ->> 'proof_url', '') = '' then
      raise exception 'Une capture est obligatoire';
    end if;
    if v_start > now() + interval '10 minutes' then raise exception 'Un run ne peut pas être dans le futur'; end if;
    if v_dist > 100000 then raise exception 'Plus de 100 km ? Vraiment ?'; end if;

    if exists (select 1 from runs where user_id = v_uid and source = v_src and external_id = v_run ->> 'external_id') then
      v_skipped := v_skipped + 1; continue;
    end if;

    select * into v_overlap from runs
    where user_id = v_uid and started_at < v_end and ended_at > v_start
    order by distance_m desc limit 1;
    if v_overlap.id is not null then
      if v_overlap.distance_m >= v_dist then v_skipped := v_skipped + 1; continue; end if;
      delete from runs where user_id = v_uid and started_at < v_end and ended_at > v_start;
    end if;

    insert into runs (user_id, source, external_id, data_origin, recording_method,
                      started_at, ended_at, duration_s, distance_m, proof_url)
    values (v_uid, v_src, v_run ->> 'external_id', v_run ->> 'data_origin',
            v_run ->> 'recording_method', v_start, v_end, (v_run ->> 'duration_s')::int, v_dist,
            v_run ->> 'proof_url');
    v_inserted := v_inserted + 1;
    if v_overlap.id is not null then continue; end if;

    for ch in
      select chn.id from participations p
      join challenges c on c.id = p.challenge_id and c.status = 'en_cours'
        and v_start >= c.starts_at and v_start < c.ends_at
      join channels chn on chn.team_id = p.team_id
      where p.user_id = v_uid
    loop
      insert into messages (channel_id, user_id, type, content, media_url)
      values (ch.id, null, 'run',
              v_pseudo || ' vient de claquer ' || replace(round(v_dist / 1000.0, 1)::text, '.', ',') || ' km'
                || case v_src when 'capture' then ' (capture)' when 'gpx' then ' (GPX)' else '' end,
              v_run ->> 'proof_url');
    end loop;
  end loop;

  return jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped);
end;
$$;

revoke execute on function public.sync_runs(jsonb) from public, anon;
grant execute on function public.sync_runs(jsonb) to authenticated;

-- Mes runs (page Compte)
create or replace function public.my_runs()
returns setof public.runs language sql stable security definer set search_path = public as $$
  select * from runs where user_id = auth.uid() order by started_at desc limit 50;
$$;
revoke execute on function public.my_runs() from public, anon;
grant execute on function public.my_runs() to authenticated;
