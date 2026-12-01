// Chat bienveillant (spec docs/specs/chat.md, V1). La base filtre à l'envoi (trigger filter_message, SQL à appliquer) ;
// ici on masque aussi à l'affichage, pour les anciens messages et tant que le trigger n'est pas en place.
const MASKED = ['merde', 'putain', 'connard', 'connasse', 'con', 'salope', 'pute', 'enculé', 'nique', 'pd'];

// lettres françaises (pas de \p{L} : pas sûr que le moteur JS d'Android le connaisse)
const LETTERS = 'A-Za-zÀ-ÖØ-öø-ÿ';

export function maskText(t: string): string {
  let out = t;
  for (const w of MASKED) {
    const re = new RegExp(`(^|[^${LETTERS}])(${w})(?=[^${LETTERS}]|$)`, 'gi');
    out = out.replace(re, (_m, pre: string, word: string) => `${pre}${word[0]}${'*'.repeat(Math.max(1, word.length - 1))}`);
  }
  return out;
}

/** Découpe un message en morceaux texte / mention (@pseudo connu) pour les mettre en valeur */
export function splitMentions(t: string, pseudos: string[]): { text: string; mention: boolean }[] {
  if (!pseudos.length || !t.includes('@')) return [{ text: t, mention: false }];
  const names = [...pseudos].sort((a, b) => b.length - a.length).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`@(${names.join('|')})`, 'gi');
  const parts: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const m of t.matchAll(re)) {
    if (m.index! > last) parts.push({ text: t.slice(last, m.index), mention: false });
    parts.push({ text: m[0], mention: true });
    last = m.index! + m[0].length;
  }
  if (last < t.length) parts.push({ text: t.slice(last), mention: false });
  return parts;
}
