// Kit d'éléments communs, DA "Piste" (V2).
// Les noms sont ceux de l'ancienne DA : chaque écran garde son code, seul le rendu change.
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { router } from 'expo-router';
import { errMsg } from '../lib/supabase';
import { C, F, FS, R, tartan, textOn, wide } from '../lib/theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  // Android dessine l'appli sous la barre d'état (heure, batterie) : on décale le contenu de sa hauteur,
  // sinon le haut de l'écran (bouton Retour, roue des réglages) est illisible et impossible à toucher.
  const insets = useSafeAreaInsets();
  // @ts-expect-error dataSet existe sur le web (animations CSS)
  const inner = <View style={s.inner} dataSet={{ kk: 'page' }}>{children}</View>;
  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>{inner}</ScrollView> : inner}
    </View>
  );
}

/** Barre du haut : GO IPPO à gauche, petite étiquette à droite */
export function TopBar({ left, right }: { left?: string; right?: string }) {
  return (
    <View style={s.topbar}>
      <Text style={s.logo}>GO IPPO</Text>
      <Text style={[s.label, { textAlign: 'right', flexShrink: 1 }]} numberOfLines={1}>{right ?? left ?? ''}</Text>
    </View>
  );
}

/** Gros titre étiré en capitales */
// La taille baisse toute seule si le mot le plus long ne tient pas dans la largeur
// (`reserve` : place prise à côté du titre, ex. un bouton rond).
// Un titre long (ex. « Clan Clan Qlan vs Moines ») rapetisse aussi pour tenir sur 3 lignes, jamais sous 28 px.
export function Title({ children, color = C.text, size = 50, reserve = 0 }: { children: ReactNode; color?: string; size?: number; reserve?: number }) {
  const { width } = useWindowDimensions();
  const longest = typeof children === 'string' ? Math.max(...children.split(/\s|\n/).map((w) => w.length)) : 0;
  const avail = Math.min(width, 1080) - 40 - reserve;
  const fit = longest ? avail / (longest * 0.95) : size;
  const total = typeof children === 'string' ? children.length : 0;
  const threeLines = total ? (3 * avail) / (total * 0.95 * 1.15) : size; // 1.15 : marge pour les retours à la ligne
  const fs = Math.min(size, fit, Math.max(FS.xl, threeLines));
  return <Text style={[s.title, { color, fontSize: fs, lineHeight: fs * 0.92, letterSpacing: -fs * 0.04 }]}>{children}</Text>;
}

/** Phrase d'ambiance en italique de magazine (Instrument Serif) */
export function Serif({ children, size = 22, color = C.text, style }: { children: ReactNode; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.serif, { fontSize: size, lineHeight: size * 1.12, color }, style]}>{children}</Text>;
}

export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}

export function P({ children, dim, style }: { children: ReactNode; dim?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.p, dim && { color: C.dim }, style]}>{children}</Text>;
}

/** Petite étiquette (ancien nom : police code) */
export function Mono({ children, style, dark }: { children: ReactNode; style?: StyleProp<TextStyle>; dark?: boolean }) {
  return <Text style={[s.label, dark && { color: C.dimOnDark }, style]}>{children}</Text>;
}

/** Sous-titre en serif rouge, sous un titre de page */
// (le paramètre color est ignoré : les couleurs de secte, trop vives, seraient illisibles sur le crème)
export function Stripe({ label }: { color?: string; label?: string }) {
  return <Serif color={C.accent} style={{ marginTop: 6, marginBottom: 14 }}>{label}</Serif>;
}

/** Fond tartan (web) : bandes en biais. Ailleurs, couleur pleine. */
export function TartanFill({ base, stripe }: { base: string; stripe?: string }) {
  if (Platform.OS !== 'web') return null;
  return <div style={{ position: 'absolute', inset: 0, backgroundImage: tartan(base, stripe) }} />;
}

/** Bloc tartan avec gros titre (ex-"carte thermique") */
export function Hero({ top, left, right, label, height = 236, base = C.accent }: { top?: string; left: string; right?: string; label?: string; height?: number; base?: string }) {
  return (
    <View style={[s.hero, { height, backgroundColor: base }]}>
      <TartanFill base={base} />
      {top ? <Text style={[s.label, s.heroLabelL]}>{top}</Text> : null}
      {label ? <Text style={[s.label, s.heroLabelR]}>{label}</Text> : null}
      <Text style={[s.heroText, { position: 'absolute', left: 16, top: 34 }]}>{left}</Text>
      {right ? <Text style={[s.heroText, { position: 'absolute', right: 16, bottom: 12, textAlign: 'right' }]}>{right}</Text> : null}
    </View>
  );
}

/** Panneau sombre (encre) */
export function DataPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    // @ts-expect-error dataSet existe sur le web
    <View style={[s.dataPanel, style]} dataSet={{ kk: 'panel' }}>
      {children}
    </View>
  );
}

/** Bloc kaki (synchro, allure, infos calmes) */
export function KhakiPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.khaki, style]}>{children}</View>;
}

export function Card({ children, color, style, onPress }: {
  children: ReactNode; color?: string; style?: StyleProp<ViewStyle>; onPress?: () => void;
}) {
  const content = (
    <View style={[s.card, style]}>
      {/* plus de pastille de couleur dans le coin (retour Geoffrey 30/11 : on ne comprend pas ce qu'elle veut dire) */}
      {children}
    </View>
  );
  void color;
  // @ts-expect-error dataSet existe sur le web
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" dataSet={{ kk: 'card' }} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{content}</Pressable> : content;
}

type BtnProps = {
  label: string;
  /** Action qu'on ne peut pas défaire : 1er appui = "Sûr ?", 2e appui (dans les 4 s) = on y va. */
  confirm?: string;
  onPress: () => unknown | Promise<unknown>;
  /** Ancienne façon de choisir le style : convertie en `tone` (4 rôles + fond foncé). */
  color?: string;
  variant?: 'solid' | 'ghost';
  /**
   * Rôle du bouton (règle unique, audit 30/11) :
   * primary = action principale, encre pleine (une seule par écran) ;
   * accent = mise en avant forte (créer, lancer), rouge plein ;
   * secondary = le reste, contour encre ;
   * danger = ce qui ne se défait pas, contour rouge sombre ;
   * onDark = sur fond foncé (bannière, panneau encre), crème.
   */
  tone?: Tone;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Permet de déclencher le bouton d'ailleurs (ex. touche Entrée dans un champ), avec le même chargement et la même erreur */
  fireRef?: { current: (() => void) | null };
};

export type Tone = 'primary' | 'accent' | 'secondary' | 'danger' | 'onDark';
function toneOf(color: string | undefined, variant: 'solid' | 'ghost'): Tone {
  if (color === C.cream) return 'onDark';
  if (color === C.danger) return 'danger';
  if (variant === 'ghost') return 'secondary';
  if (color === C.accent || color === C.accent || color === C.accent) return 'accent';
  return 'primary';
}
const TONES: Record<Tone, { solid: boolean; bg: string; fg: string }> = {
  primary: { solid: true, bg: C.text, fg: C.bg },
  accent: { solid: true, bg: C.accent, fg: C.cream },
  secondary: { solid: false, bg: 'transparent', fg: C.text },
  danger: { solid: false, bg: 'transparent', fg: C.danger },
  onDark: { solid: true, bg: C.cream, fg: C.ink },
};

/** Bouton pilule qui gère seul le chargement et affiche l'erreur */
export function Button({ label, onPress, color, variant = 'solid', tone, disabled, small, style, confirm, fireRef }: BtnProps) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [arming, setArming] = useState(false);
  useEffect(() => {
    if (!arming) return;
    const t = setTimeout(() => setArming(false), 4000);
    return () => clearTimeout(t);
  }, [arming]);
  const t = TONES[tone ?? toneOf(color, variant)];
  // onDark en contour (variant ghost) : bordure et texte crème
  const ghostOnDark = (tone ?? toneOf(color, variant)) === 'onDark' && variant === 'ghost';
  const solid = (t.solid && !ghostOnDark) || arming;
  const bg = arming ? C.danger : t.bg;
  const fg = arming ? C.cream : ghostOnDark ? C.cream : t.fg;
  const text = arming ? (confirm ?? 'Sûr ? Appuie encore') : label;
  const press = async () => {
    if (confirm && !arming) { setArming(true); return; }
    setArming(false); setErr(null); setBusy(true);
    try { await onPress(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  if (fireRef) fireRef.current = () => { if (!disabled && !busy) void press(); };
  return (
    <View style={[{ maxWidth: '100%' }, style]}>
      <Pressable
        // @ts-expect-error dataSet existe sur le web
        dataSet={{ kk: solid ? 'btn' : 'btn-ghost' }}
        accessibilityRole="button"
        accessibilityLabel={text}
        disabled={disabled || busy}
        onPress={press}
        style={({ pressed }) => [
          s.btn, small && s.btnSmall, // même hauteur, juste un peu moins large
          solid ? { backgroundColor: bg } : { borderColor: fg, borderWidth: 1.5 },
          (disabled || busy) && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.97 }] },
        ]}
      >
        {busy ? <ActivityIndicator color={fg} /> :
          <Text style={[s.btnText, { color: fg, textAlign: 'center' }]}>{text.toUpperCase()}</Text>}
      </Pressable>
      {err ? <ErrorText>{err}</ErrorText> : null}
    </View>
  );
}

/** Bouton rond (ex : + pour créer) */
/** Icônes de l'appli : un seul jeu, trait de 2.2, taille fixe. Jamais de caractère (← ⚙ +) à la place. */
export type IconName = 'back' | 'settings' | 'plus' | 'close' | 'chevron-down' | 'send' | 'share' | 'check' | 'chevron-right' | 'bell';
export function Icon({ name, size = 20, color = C.text }: { name: IconName; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'back' ? <Path d="M15 5l-7 7 7 7" {...p} /> : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...p} /> : null}
      {name === 'close' ? <Path d="M6 6l12 12M18 6L6 18" {...p} /> : null}
      {name === 'chevron-down' ? <Path d="M6 9l6 6 6-6" {...p} /> : null}
      {name === 'check' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} /> : null}
      {name === 'chevron-right' ? <Path d="M9 6l6 6-6 6" {...p} /> : null}
      {name === 'send' ? <Path d="M5 12h14M13 6l6 6-6 6" {...p} /> : null}
      {name === 'bell' ? <Path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16zM10 20.5a2.2 2.2 0 004 0" {...p} /> : null}
      {name === 'share' ? <Path d="M12 15V4M7 9l5-5 5 5M5 14v5h14v-5" {...p} /> : null}
      {name === 'settings' ? (
        <>
          <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" {...p} />
          <Circle cx="15" cy="7" r="2" {...p} />
          <Circle cx="9" cy="17" r="2" {...p} />
        </>
      ) : null}
    </Svg>
  );
}

/** Bouton rond à icône : 44 px partout (cible tactile), icône 20 px. solid = fond encre. */
export function IconButton({ icon, label, onPress, solid, light, disabled }: {
  icon: IconName; label: string; onPress: () => void; solid?: boolean; light?: boolean; disabled?: boolean;
}) {
  // light : sur fond foncé (bannière, cartouche) ; solid : fond encre
  const fg = solid ? C.bg : light ? C.cream : C.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [s.iconBtn, solid && { backgroundColor: C.text, borderColor: C.text }, light && { borderColor: C.cream },
        disabled && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.95 }] }]}>
      <Icon name={icon} size={20} color={fg} />
    </Pressable>
  );
}

/** Lien texte (action secondaire à côté d'un titre) : pas un bouton épais, juste du texte souligné */
export function TextLink({ label, onPress, color = C.accent }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={12}>
      {({ pressed }) => <Text style={[s.textLink, { color, opacity: pressed ? 0.6 : 1 }]}>{label}</Text>}
    </Pressable>
  );
}

/** Barre de recherche ronde (bordure rouge quand on tape dedans), avec × pour effacer */
export function SearchField({ value, onChangeText, placeholder, onFocus, onClear }: {
  value: string; onChangeText: (t: string) => void; placeholder: string; onFocus?: () => void; onClear?: () => void;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.search, focus && { borderColor: C.accent }]}>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.dim}
        accessibilityLabel={placeholder} style={s.searchInput}
        onFocus={() => { setFocus(true); onFocus?.(); }} onBlur={() => setFocus(false)} />
      {value || onClear ? <IconButton icon="close" label="Effacer la recherche" onPress={() => { onChangeText(''); onClear?.(); }} /> : null}
    </View>
  );
}

/** Enlève accents et majuscules pour comparer des noms */
export const normName = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Liste dans une boîte qui défile (hauteur de `rows` lignes) ; la suite se charge toute seule en descendant.
 * Remplace « Afficher les X autres » quand la liste peut devenir longue (100 disciples).
 */
export function ScrollList<T>({ items, keyOf, render, rows = 10, rowH = 56, step = 10 }: {
  items: T[]; keyOf: (t: T) => string; render: (t: T) => ReactNode; rows?: number; rowH?: number; step?: number;
}) {
  const [n, setN] = useState(rows + step);
  const boxed = items.length > rows;
  const body = items.slice(0, n).map((t) => <View key={keyOf(t)}>{render(t)}</View>);
  if (!boxed) return <View>{body}</View>;
  return (
    <View>
      <ScrollView style={[s.scrollBox, { maxHeight: rows * rowH }]} nestedScrollEnabled scrollEventThrottle={100}
        onScroll={(e) => {
          const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
          if (n < items.length && contentOffset.y + layoutMeasurement.height > contentSize.height - rowH * 3) setN(n + step);
        }}>
        {body}
      </ScrollView>
      <Text style={s.scrollHint}>{items.length} au total, fais défiler la liste</Text>
    </View>
  );
}

/** Retour, le même sur tous les écrans : icône + mot, aligné à gauche. Sans historique : retour à l'accueil. */
export function BackButton({ label = 'Retour', to }: { label?: string; to?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      onPress={() => (to ? router.navigate(to as never) : router.canGoBack() ? router.back() : router.navigate('/'))}
      style={({ pressed }) => [s.back, pressed && { opacity: 0.6 }]}>
      <View style={s.backIcon}><Icon name="back" size={18} /></View>
      <Text style={s.backText}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Les N premiers d'une liste, puis « Afficher les X autres » / « Réduire » */
export function useShowMore<T>(list: T[], n = 5) {
  const [open, setOpen] = useState(false);
  const rest = Math.max(0, list.length - n);
  return {
    visible: open ? list : list.slice(0, n),
    more: rest > 0 ? (
      <Button label={open ? 'Réduire' : `Afficher les ${rest} autres`} small variant="ghost"
        style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => setOpen(!open)} />
    ) : null,
  };
}

/** Statut en couleur (course ou défi) : remplace les pastilles. Annulé = rouge sombre, bien visible. */
const STATUS_STYLE: Record<string, { label: string; bg: string; fg: string }> = {
  inscriptions: { label: 'Inscriptions', bg: C.text, fg: C.bg },
  en_cours: { label: 'En cours', bg: C.khaki, fg: C.cream },
  termine: { label: 'Terminée', bg: C.panel2, fg: C.text },
  annule: { label: 'Annulée', bg: C.danger, fg: C.white },
  propose: { label: 'En attente', bg: C.text, fg: C.bg },
  accepte: { label: 'Accepté', bg: C.khaki, fg: C.cream },
  lance: { label: 'En cours', bg: C.khaki, fg: C.cream },
  decline: { label: 'Refusé', bg: C.danger, fg: C.white },
};
export function StatusBadge({ status }: { status: string }) {
  const st = STATUS_STYLE[status] ?? { label: status, bg: C.panel2, fg: C.text };
  return <Badge label={st.label} color={st.bg} textColor={st.fg} />;
}

export function RoundButton({ label, onPress, icon = 'plus' }: { label: string; onPress: () => void; icon?: IconName }) {
  return <IconButton icon={icon} label={label} onPress={onPress} solid />;
}

export function Input(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={[s.label, { marginBottom: 6 }]}>{label}</Text> : null}
      <TextInput placeholderTextColor={C.dim} style={[s.input, style]} {...rest} />
    </View>
  );
}

/** Pastille de choix : contour encre, pleine quand elle est choisie */
export function Chip({ label, active, onPress, color = C.text }: { label: string; active?: boolean; onPress: () => void; color?: string }) {
  const bg = color === C.accent ? C.accent : color;
  return (
    // @ts-expect-error dataSet existe sur le web
    <Pressable onPress={onPress} dataSet={{ kk: 'chip' }} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }} style={[s.chip, active && { backgroundColor: bg, borderColor: bg }]}>
      <Text style={[s.chipText, active && { color: textOn(bg) }]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Onglets soulignés en rouge (Toutes / 3 v 3 / …) */
export function Tabs<T extends string | number | null>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  // une seule ligne : si les onglets ne tiennent pas (téléphone étroit), on fait glisser la rangée
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabs} contentContainerStyle={{ columnGap: 22, paddingRight: 8 }}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable key={String(it.id)} onPress={() => onChange(it.id)} accessibilityRole="button" accessibilityLabel={it.label} accessibilityState={{ selected: on }} style={[s.tab, on && s.tabOn]}>
            <Text style={[s.tabText, on && { color: C.text }]}>{it.label.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <Text style={s.error}>{children}</Text>;
}

export function Loading() {
  return <View style={{ padding: 40 }}><ActivityIndicator color={C.accent} size="large" /></View>;
}

/** Message "rien ici" : une phrase en serif entre deux filets */
export function Empty({ children }: { children: ReactNode }) {
  return <View style={s.empty}><Serif size={22}>{children}</Serif></View>;
}

export function Badge({ label, color = 'transparent', textColor }: { label: string; color?: string; textColor?: string }) {
  const bg = color === 'transparent' ? C.panel2 : color === C.accent ? C.accent : color;
  const fg = textColor ?? textOn(bg);
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

/** Bandeau défilant en continu (web) */
export function Marquee({ words, bg = C.text, fg = C.cream }: { words: string[]; bg?: string; fg?: string }) {
  const line = words.map((w) => `${w}   •   `).join('');
  if (Platform.OS !== 'web') {
    return <View style={[s.marquee, { backgroundColor: bg }]}><Text numberOfLines={1} style={[s.marqueeText, { color: fg }]}>{line}</Text></View>;
  }
  return (
    <View style={[s.marquee, { backgroundColor: bg }]}>
      <div className="kk-marquee">
        <span style={{ color: fg }}>{line.repeat(4)}</span>
        <span style={{ color: fg }} aria-hidden="true">{line.repeat(4)}</span>
      </div>
    </View>
  );
}

/** Deux colonnes sur grand écran, une seule sur téléphone */
export function Columns({ left, right, ratio = 1.4 }: { left: ReactNode; right: ReactNode; ratio?: number }) {
  const { width } = useWindowDimensions();
  if (width < 980) return <View>{left}{right}</View>;
  return (
    <View style={{ flexDirection: 'row', gap: 28, alignItems: 'flex-start' }}>
      <View style={{ flex: ratio, minWidth: 0 }}>{left}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{right}</View>
    </View>
  );
}

/** Chiffre géant étiré */
export function BigNumber({ value, unit, color = C.text, size = 56 }: { value: string; unit?: string; color?: string; size?: number }) {
  return (
    <Text style={[s.big, { color, fontSize: size, lineHeight: size * 0.95, letterSpacing: -size * 0.05 }]}>
      {value}{unit ? <Text style={[s.big, { fontSize: Math.max(13, size * 0.32), letterSpacing: 0 }]}> {unit.toUpperCase()}</Text> : null}
    </Text>
  );
}

/** Texte de tous les boutons, puces et onglets */
export const BTN_TEXT = { fontFamily: F.body, fontWeight: '800' as const, fontSize: FS.btn, letterSpacing: 0.4, ...wide(115) };

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  inner: { width: '100%', maxWidth: 1080, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 20 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 20, paddingBottom: 18 },
  logo: { fontFamily: F.logo, fontWeight: '900', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  title: { fontFamily: F.display, fontWeight: '900', textTransform: 'uppercase', ...wide(125) },
  serif: { fontFamily: F.serif, fontWeight: '400' },
  h2: { fontFamily: F.display, fontWeight: '800', color: C.text, fontSize: FS.lg, letterSpacing: -0.4, marginTop: 28, marginBottom: 12, ...wide(125) },
  p: { color: C.text, fontSize: FS.sm, lineHeight: 22, fontFamily: F.body },
  label: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs, color: C.dim, letterSpacing: 0.2, ...wide(115) },
  hero: { overflow: 'hidden', marginBottom: 14, position: 'relative', borderRadius: R.card },
  heroLabelL: { position: 'absolute', left: 16, top: 14, color: C.cream },
  heroLabelR: { position: 'absolute', right: 16, top: 14, color: C.cream },
  heroText: { fontFamily: F.display, fontWeight: '900', fontSize: FS.hero, lineHeight: 42, color: C.cream, textTransform: 'uppercase', letterSpacing: -1.8, ...wide(125) },
  dataPanel: { backgroundColor: C.dark, padding: 20, borderRadius: R.card, overflow: 'hidden', position: 'relative' },
  khaki: { backgroundColor: C.khaki, padding: 20, borderRadius: R.card, marginBottom: 14, gap: 8 },
  card: { backgroundColor: C.panel, padding: 18, marginBottom: 12, borderRadius: R.card, position: 'relative', overflow: 'hidden' },
  cardMark: { position: 'absolute', right: 14, top: 14, width: 8, height: 8, borderRadius: R.sq },
  // Règle unique des boutons du site : 44 px de haut, texte gras, majuscules, 13 px
  btn: { minHeight: 44, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: R.pill },
  btnSmall: { paddingHorizontal: 14 },
  btnText: BTN_TEXT,
  textLink: { fontFamily: F.body, fontWeight: '700', fontSize: FS.btn },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, paddingLeft: 16, paddingRight: 2, backgroundColor: C.bg, marginBottom: 10 },
  searchInput: { flex: 1, minHeight: 44, fontFamily: F.body, fontSize: FS.md, color: C.text, outlineStyle: 'none' } as object,
  scrollBox: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  scrollHint: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 6 },
  iconBtn: { width: 44, height: 44, borderRadius: R.round, borderWidth: 1.5, borderColor: C.text, alignItems: 'center', justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 44, marginTop: 12 },
  backIcon: { width: 32, height: 32, borderRadius: R.card, borderWidth: 1.5, borderColor: C.text, alignItems: 'center', justifyContent: 'center' },
  backText: { ...BTN_TEXT, color: C.text },
  input: { backgroundColor: C.panel, color: C.text, paddingHorizontal: 14, paddingVertical: 12, fontSize: FS.md, borderWidth: 1.5, borderColor: C.line, borderRadius: R.card, fontFamily: F.body },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, backgroundColor: 'transparent' },
  chipText: { ...BTN_TEXT, color: C.text },
  tabs: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: C.line, marginBottom: 16 },
  tab: { paddingTop: 10, paddingBottom: 10, minHeight: 44, borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: C.accent },
  tabText: { ...BTN_TEXT, color: C.dim },
  error: { color: C.danger, marginTop: 6, fontSize: FS.btn, fontFamily: F.body, fontWeight: '700' },
  empty: { paddingVertical: 22, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, marginBottom: 14 },
  badge: { paddingHorizontal: 8, paddingVertical: 6, alignSelf: 'flex-start' },
  badgeText: { fontSize: FS.xs, fontFamily: F.body, fontWeight: '800', ...wide(115) },
  big: { fontFamily: F.display, fontWeight: '900', ...wide(125) },
  marquee: { overflow: 'hidden', paddingVertical: 8 },
  marqueeText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, letterSpacing: 0.6 },
});
