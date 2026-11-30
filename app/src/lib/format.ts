export function km(m: number | null | undefined, digits = 1): string {
  return ((m ?? 0) / 1000).toFixed(digits).replace('.', ',');
}

export function duration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export function pace(distance_m: number, duration_s: number): string {
  if (!distance_m) return '-';
  const secPerKm = duration_s / (distance_m / 1000);
  return `${Math.floor(secPerKm / 60)}:${String(Math.round(secPerKm % 60)).padStart(2, '0')} /km`;
}

const tz = 'Europe/Paris';

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function dateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { timeZone: tz, day: 'numeric', month: 'short' });
}

export function timeLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'terminé';
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

/**
 * L'heure "murale" de Paris pour une date, rangée dans les champs UTC d'un Date
 * (lire avec getUTCDay, getUTCDate...). Remplace new Date(x.toLocaleString(...)) :
 * Hermes (Android) ne sait pas relire ce texte et renvoyait "Invalid Date" (undefined NaN).
 */
export function parisWall(date: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')));
}

/** Minuit (heure de Paris) dans n jours, en ISO */
export function parisMidnightIn(days: number): string {
  const now = new Date();
  const wall = parisWall(now);
  const offsetMs = wall.getTime() - Math.floor(now.getTime() / 1000) * 1000;
  const target = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + days);
  return new Date(target - offsetMs).toISOString();
}

export function nextMondayParis(): string {
  const day = parisWall().getUTCDay(); // 0 dimanche
  const add = ((8 - day) % 7) || 7;
  return parisMidnightIn(add);
}

export const MODE_LABEL: Record<string, string> = {
  ouverte: 'Course ouverte',
  battle_royale: 'Course interne',
  mission_divine: 'Défi entre clubs',
};

export const STATUS_LABEL: Record<string, string> = {
  inscriptions: 'Inscriptions',
  en_cours: 'En cours',
  termine: 'Terminée',
  annule: 'Annulée',
};

/** Nom court d'une secte : sans l'article ni le complément (« Les Moines du Fractionné » -> « Moines ») */
export function shortSecte(name: string): string {
  const n = name.trim().replace(/^(les|la|le)\s+/i, '').replace(/^l['’]\s*/i, '');
  const cut = n.split(/\s+(?:du|de|des|d['’])\s*/i)[0];
  return cut || name;
}

/**
 * Nom affiché d'une course. Une mission divine s'appelle en base « Mission divine : A vs B » :
 * le badge dit déjà que c'est une mission, on affiche « Clan Clan Qlan vs Moines ».
 */
export function courseName(c: { name: string; mode?: string }): string {
  const m = c.name.match(/^Mission divine\s*:\s*(.+?)\s+vs\s+(.+)$/i);
  if (!m) return c.name;
  return `${shortSecte(m[1])} vs ${shortSecte(m[2])}`;
}
