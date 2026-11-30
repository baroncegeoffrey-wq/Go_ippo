-- Tâche planifiée : chaque minute, forme les missions du lundi, lance et clôture les courses.
create extension if not exists pg_cron;

select cron.schedule('kill-km-tick', '* * * * *', $$ select public.tick_challenges(); $$);
