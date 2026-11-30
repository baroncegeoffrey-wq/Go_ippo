-- Correctif appliqué juste après l'audit du 29/11 : search_path fixé sur la fonction de contrôle des runs.
alter function public.check_run_plausible() set search_path = public, pg_temp;
