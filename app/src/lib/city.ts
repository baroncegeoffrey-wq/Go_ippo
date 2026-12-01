// La ville du coureur (retour Max + Geoffrey, 01/12) :
// - la ville qu'il représente (home_city), choisie à la main, jamais d'adresse ;
// - en déplacement, une autre ville le temps d'un séjour (away_city jusqu'à away_until).
// La ville « active » sert à filtrer clubs, sorties, courses et quartiers. Les km, eux, ne changent pas :
// ils comptent toujours pour ton club, et pour le quartier où le run démarre.
// Tant que le SQL de supabase/a-appliquer/ n'est pas appliqué, ces colonnes n'existent pas : supported = false.
import { useAuth } from './auth';
import { useLoad } from './data';
import { supabase } from './supabase';

export function useMyCity() {
  const { profile, refreshProfile } = useAuth();
  const supported = !!profile && 'home_city' in profile;
  const home = profile?.home_city ?? null;
  const awayOn = !!profile?.away_city && !!profile?.away_until && new Date(profile.away_until).getTime() > Date.now();
  const away = awayOn ? profile!.away_city! : null;
  return { supported, home, away, awayUntil: awayOn ? profile!.away_until! : null, active: away ?? home, refresh: refreshProfile };
}

/** "8 déc." en heure de Paris */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' });

/** Compare deux noms de ville sans accents ni majuscules */
export const sameCity = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() === b.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Ville choisie par chaque club (colonne sectes.city, SQL à appliquer). On lit la table entière avec select('*')
 * pour ne pas planter tant que la colonne n'existe pas : dans ce cas la carte est vide et on garde la ville devinée.
 */
export function useClubCities() {
  return useLoad(async () => {
    const { data } = await supabase.from('sectes').select('*');
    const m = new Map<string, string>();
    ((data ?? []) as { id: string; city?: string | null }[]).forEach((r) => { if (r.city) m.set(r.id, r.city); });
    return m;
  });
}
