-- Ceinture et bretelles : la table des réponses n'est pas ouverte aux visiteurs, même vide (la RLS bloquait déjà).
revoke all on public.interviews from anon;
revoke insert, update, delete on public.interviews from authenticated;
