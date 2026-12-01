-- Questionnaire d'interview (personas), ouvert à tous sans compte : /questionnaire sur le site.
-- Les réponses s'écrivent seulement par la fonction submit_interview (taille limitée), et seul l'admin les lit.
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and length(answers::text) <= 6000),
  contact text check (contact is null or length(contact) <= 120),
  source text check (source is null or length(source) <= 40),
  created_at timestamptz not null default now()
);
alter table public.interviews enable row level security;
create policy interviews_admin_select on public.interviews for select to authenticated using (is_admin());

create or replace function public.submit_interview(p_answers jsonb, p_contact text default null, p_source text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb then raise exception 'Réponses vides'; end if;
  if length(p_answers::text) > 6000 then raise exception 'Réponses trop longues'; end if;
  -- garde-fou simple contre les envois en rafale : 30 réponses par minute au plus pour tout le site
  if (select count(*) from interviews where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Trop de réponses en même temps, réessaie dans une minute';
  end if;
  insert into interviews (answers, contact, source)
  values (p_answers, nullif(left(trim(coalesce(p_contact, '')), 120), ''), nullif(left(coalesce(p_source, ''), 40), ''));
end $$;

revoke all on function public.submit_interview(jsonb, text, text) from public;
grant execute on function public.submit_interview(jsonb, text, text) to anon, authenticated;
