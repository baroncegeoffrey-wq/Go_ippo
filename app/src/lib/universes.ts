// Chaque couleur de secte = un "tartan" (bandes en biais façon piste) dans un ton terreux.
// La couleur vive choisie en base reste la même ; à l'écran on la traduit en ton Piste (plus calme, plus mode).
import { tartan } from './theme';

export type Universe = {
  color: string;   // couleur enregistrée en base
  code: string;    // étiquette, ex : "PISTE 01 / LILAS"
  name: string;    // nom de la couleur
  deep: string;    // ton Piste (fond du bandeau)
  thermal: string; // motif CSS (web) : ancien nom gardé pour ne pas casser les écrans
};

const U: Universe[] = [
  { color: '#B9A6FF', name: 'Lilas', deep: '#5B4F7A' },
  { color: '#C8FF00', name: 'Citron', deep: '#5E6B43' },     // kaki
  { color: '#2D5BFF', name: 'Électrique', deep: '#2F4A6B' },
  { color: '#9DB38A', name: 'Sauge', deep: '#4F6B55' },
  { color: '#FF6FB0', name: 'Rose', deep: '#8A3F5A' },
  { color: '#8FE3FF', name: 'Ciel', deep: '#3F6B7A' },
  { color: '#FFE14D', name: 'Soleil', deep: '#C7432C' },     // tartan
  { color: '#111111', name: 'Encre', deep: '#2A2D22' },
].map((u, i) => ({
  ...u,
  thermal: tartan(u.deep),
  code: `PISTE ${String(i + 1).padStart(2, '0')} / ${u.name.toUpperCase()}`,
}));

export const UNIVERSES = U;

export function universe(color?: string | null): Universe {
  return U.find((u) => u.color.toLowerCase() === (color ?? '').toLowerCase()) ?? U[0];
}

/** Plus de grain dans la DA Piste (gardé pour compatibilité) */
export const GRAIN = 'none';
