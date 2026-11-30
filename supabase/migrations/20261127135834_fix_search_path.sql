-- Corrige les alertes de sécurité Supabase (search_path figé)
alter function public.next_monday() set search_path = public;
alter function public.paris_midnight(date) set search_path = public;
alter function public.new_code() set search_path = public;
