-- Connexion Google : le pseudo vient du prénom Google, la photo de profil aussi.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, pseudo, avatar_url)
  values (new.id,
          left(coalesce(nullif(new.raw_user_meta_data ->> 'pseudo', ''),
                        nullif(split_part(new.raw_user_meta_data ->> 'full_name', ' ', 1), ''),
                        nullif(split_part(new.raw_user_meta_data ->> 'name', ' ', 1), ''),
                        split_part(new.email, '@', 1)), 24),
          coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
