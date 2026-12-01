// DA Go Ippo "Piste" (V2) : running hype, piste d'athlé.
// Fond crème, encre presque noire, un accent rouge brique (le tartan de la piste), un kaki pour le calme.
// Typo : Archivo très grasse et étirée pour les titres et les chiffres, Instrument Serif pour les phrases d'ambiance.
import { Appearance, Platform, type TextStyle } from 'react-native';

export const ACCENT = '#C7432C'; // rouge tartan
export const KHAKI = '#5E6B43';

const LIGHT = {
  bg: '#EEEDE8',        // crème
  panel: '#F8F7F3',     // cartes, un ton plus clair que le fond
  panel2: '#E2E0D8',    // pistes de barres, champs
  dark: '#1C1C1A',      // panneaux sombres, barre de navigation, ce qui est « à moi » (texte crème dessus)
  darkLine: '#3A3A36',
  line: '#CFCDC4',      // séparateurs fins
  soft: '#CFCDC4',
  text: '#1C1C1A',
  dim: '#6A6A62',
  dimOnDark: '#B9B7AC',
  accent: ACCENT,
  khaki: KHAKI,
  cream: '#F4EFE6',     // texte clair sur rouge, kaki ou panneau sombre (le même dans les deux modes)
  danger: '#9E3220',
  white: '#FFFFFF',
  ok: '#9DB38A',        // pastille « synchro prête » sur fond encre
  ink: '#1C1C1A',       // texte sur fond crème (le même dans les deux modes)
};

// Mode sombre (demande n°1 des coureurs chez Strava) : même DA, la piste la nuit.
// Règle : `text` s'inverse ; `dark` reste un panneau foncé (un ton au-dessus du fond) où l'on écrit en crème.
const DARK: typeof LIGHT = {
  bg: '#141413',
  panel: '#1F1F1D',
  panel2: '#2B2B28',
  dark: '#2E2E2A',
  darkLine: '#45453F',
  line: '#34342F',
  soft: '#3E3E38',
  text: '#EEEDE8',
  dim: '#A6A499',
  dimOnDark: '#B9B7AC',
  accent: '#D24A32',
  khaki: '#6F7D50',
  cream: '#F4EFE6',
  danger: '#D2563F',
  white: '#FFFFFF',
  ok: '#9DB38A',
  ink: '#1C1C1A',
};

export type ThemeChoice = 'system' | 'light' | 'dark';
const KEY = 'go-ippo-theme';

/** Choix enregistré (web : dans le navigateur). Sur Android, l'appli suit le réglage du téléphone. */
export function themeChoice(): ThemeChoice {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return 'system';
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
}

function systemDark(): boolean {
  if (Platform.OS === 'web') return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return Appearance.getColorScheme() === 'dark';
}

/** Lu une seule fois, au démarrage : les styles sont calculés avec ces couleurs (changer = recharger la page) */
export const IS_DARK = themeChoice() === 'dark' || (themeChoice() === 'system' && systemDark());

/** Web : enregistre le choix et recharge pour l'appliquer partout */
export function setThemeChoice(v: ThemeChoice) {
  if (Platform.OS !== 'web') return;
  try { if (v === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch { /* navigation privée */ }
  window.location.reload();
}

export const C = IS_DARK ? DARK : LIGHT;

/**
 * Échelle de texte : on ne met JAMAIS une taille en dur, on prend une de ces marches.
 * Les chiffres géants (BigNumber) gardent leur propre taille (50 ou 64).
 */
export const FS = {
  xs: 12,   // légendes, étiquettes, barre d'onglets
  btn: 13,  // boutons, puces, onglets (BTN_TEXT)
  sm: 15,   // texte courant
  md: 17,   // texte fort, noms, champs de saisie
  lg: 22,   // sous-titres (H2), phrases en serif
  xl: 28,   // titres de cartouche, compteurs
  xxl: 34,  // gros chiffres, nom du profil
  hero: 50, // titres de page, nom de la divinité
} as const;

/** Arrondis : 4 choix seulement */
export const R = {
  sq: 4,      // cases, badges, petites étiquettes
  card: 10,   // cartes, panneaux, champs
  round: 22,  // boutons ronds (icônes 44 px)
  pill: 999,  // boutons pilule, puces, recherche
} as const;

// Web : polices Google (FONT_LINK) + police variable étirée avec wide().
// Android : polices embarquées dans l'APK (plugin expo-font dans app.json, fichiers dans assets/fonts).
// Android ne sait pas étirer une police : on embarque une version "Expanded" déjà étirée pour les titres.
const WEB_F = {
  display: 'Archivo, "Arial Black", sans-serif',     // gros titres et chiffres (900 + étiré)
  logo: 'Archivo, "Arial Black", sans-serif',
  body: 'Archivo, "Helvetica Neue", Arial, sans-serif',
  mono: 'Archivo, "Helvetica Neue", Arial, sans-serif', // ancien nom : étiquettes, maintenant en Archivo grasse
  serif: '"Instrument Serif", Georgia, serif',          // phrases d'ambiance
};
const NATIVE_F = {
  display: 'ArchivoExpanded',
  logo: 'ArchivoExpanded',
  body: 'Archivo',
  mono: 'ArchivoExpanded',
  serif: 'InstrumentSerif',
};
export const F = Platform.OS === 'web' ? WEB_F : NATIVE_F;

export const FONT_LINK =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Instrument+Serif&display=swap';

/**
 * Largeur de la police (Archivo est "variable" : on peut l'étirer jusqu'à 125 %).
 * Uniquement sur le web. Sur Android, F.display / F.mono pointent déjà vers ArchivoExpanded (police pré-étirée).
 */
export function wide(pct = 125): TextStyle {
  return Platform.OS === 'web' ? ({ fontStretch: `${pct}%` } as unknown as TextStyle) : {};
}

// Palette des sectes et des équipes (même liste que la contrainte en base : ne pas changer les valeurs)
export const SECTE_COLORS = ['#B9A6FF', '#C8FF00', '#2D5BFF', '#9DB38A', '#FF6FB0', '#8FE3FF', '#FFE14D', '#111111'];
export const COLOR_NAMES: Record<string, string> = {
  '#B9A6FF': 'Lilas', '#C8FF00': 'Citron', '#2D5BFF': 'Électrique', '#9DB38A': 'Sauge',
  '#FF6FB0': 'Rose', '#8FE3FF': 'Ciel', '#FFE14D': 'Soleil', '#111111': 'Encre',
};

/** Texte lisible (noir ou blanc) sur une couleur donnée */
export function textOn(hex: string | null | undefined): string {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return C.text; // pas de fond connu : couleur du texte courant
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Fond clair : toujours l'encre (en mode sombre, C.text est clair : on aurait du blanc sur blanc, retour Max 01/12)
  return L > 0.22 ? C.ink : '#FFFFFF';
}

/** Motif "tartan" : bandes en biais comme le revêtement d'une piste (web) */
export function tartan(base: string, stripe = 'rgba(0,0,0,0.08)', w = 30): string {
  return `repeating-linear-gradient(115deg, ${base} 0 ${w}px, ${stripe} ${w}px ${w + 2}px), linear-gradient(${base}, ${base})`;
}

/** Ancien dégradé thermique : remplacé par le tartan rouge (gardé sous ce nom pour la page de connexion) */
export const THERMAL_BG = tartan(ACCENT, '#B63B26');
export const GRID_BG = 'none';
