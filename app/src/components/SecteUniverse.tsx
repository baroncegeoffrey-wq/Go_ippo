// Visuels de secte, DA Piste : chaque secte a son tartan (bandes en biais) dans un ton terreux.
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { C, F, FS, R, wide } from '../lib/theme';
import { UNIVERSES, universe, type Universe } from '../lib/universes';
import { Serif } from './ui';

/** Fond tartan de la couleur (web), couleur pleine ailleurs. Ancien nom "Thermal" gardé. */
export function Thermal({ u }: { u: Universe }) {
  if (Platform.OS !== 'web') return null;
  return <div style={{ position: 'absolute', inset: 0, backgroundImage: u.thermal }} />;
}

/** Bannière de la secte : tartan pleine largeur, devise en serif, nom géant */
/** Initiale d'un club sans l'article : « Les Moines » → M (audit 01/12) */
export function clubInitial(name: string) {
  const n = name.trim().replace(/^(les|la|le|l['’])\s*/i, '');
  return ((n || name.trim())[0] ?? '?').toUpperCase();
}

export function SecteBanner({ name, color, description, right, action, compact }: { name: string; color: string; description?: string | null; right?: string; action?: ReactNode; compact?: boolean }) {
  const u = universe(color);
  const { width } = useWindowDimensions();
  // le plus long mot du nom doit tenir sur une ligne : « FRACTIONNÉ » se coupait en deux sur téléphone (audit 01/12)
  const longest = Math.max(...name.toUpperCase().split(/\s+/).map((w) => w.length), 1);
  const nameSize = Math.max(28, Math.min(FS.hero, Math.floor((Math.min(width, 1100) - 88 - (action ? 56 : 0)) / (longest * 0.86))));
  // version compacte pour ton club (retour Geoffrey 01/12 : le grand bandeau prenait un tiers de l'écran à chaque onglet)
  if (compact) return (
    <View style={[s.compact, { backgroundColor: u.deep }]}>
      <Thermal u={u} />
      <View style={s.mono}><Text style={[s.monoT, { color: u.deep }]}>{clubInitial(name)}</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.cName} numberOfLines={2}>{name}</Text>
        <Text style={s.cMeta} numberOfLines={2}>{description ? `${description} ` : ''}{right ? `${description ? '· ' : ''}${right}` : ''}</Text>
      </View>
      {action}
    </View>
  );
  return (
    <View style={[s.banner, { backgroundColor: u.deep }]}>
      <Thermal u={u} />
      <Text style={s.label}>{right ?? u.code}</Text>
      <View style={action ? { paddingRight: 56 } : undefined}>
        {description ? <Serif size={22} color={C.cream}>{description}</Serif> : null}
        <Text style={[s.name, { fontSize: nameSize, lineHeight: Math.round(nameSize * 0.92), letterSpacing: nameSize < FS.hero ? -1.2 : -2.2 }]}>{name}</Text>
      </View>
      {action ? <View style={{ position: 'absolute', right: 16, bottom: 16 }}>{action}</View> : null}
    </View>
  );
}

/** Choix de la couleur : une vignette tartan par couleur */
export function UniversePicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <View style={s.grid}>
      {UNIVERSES.map((u) => {
        const on = u.color.toLowerCase() === value.toLowerCase();
        return (
          // @ts-expect-error dataSet existe sur le web
          <Pressable key={u.color} dataSet={{ kk: 'card' }} onPress={() => onChange(u.color)} accessibilityLabel={u.name} accessibilityState={{ selected: on }}
            style={[s.card, { backgroundColor: u.deep }, on && s.cardOn]}>
            <Thermal u={u} />
            <Text style={[s.cardLabel, u.name.length > 8 && { fontSize: 10, letterSpacing: -0.2 }]} numberOfLines={1}>{u.name.toUpperCase()}</Text>
            {on ? <View style={s.check}><Text style={s.checkText}>CHOISIE</Text></View> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Petite pastille ronde de la couleur (classements, listes) */
export function ThermalDot({ color, size = 18 }: { color: string; size?: number }) {
  const u = universe(color);
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: u.deep }} />;
}

const s = StyleSheet.create({
  compact: { position: 'relative', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: R.card, marginBottom: 6 },
  mono: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' },
  monoT: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, ...wide(120) },
  cName: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, lineHeight: 26, color: C.cream, textTransform: 'uppercase', letterSpacing: -0.6, ...wide(125) },
  cMeta: { fontFamily: F.body, fontWeight: '600', fontSize: FS.xs, color: C.cream, opacity: 0.85, marginTop: 3 },
  banner: { position: 'relative', overflow: 'hidden', minHeight: 300, padding: 20, justifyContent: 'space-between', borderRadius: R.card, marginBottom: 6 },
  label: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs, color: C.dimOnDark, ...wide(115) },
  name: { fontFamily: F.display, fontWeight: '900', fontSize: FS.hero, lineHeight: 46, color: C.cream, textTransform: 'uppercase', letterSpacing: -2.2, marginTop: 4, ...wide(125) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { width: 104, height: 72, padding: 8, position: 'relative', overflow: 'hidden', justifyContent: 'flex-end', borderRadius: R.card },
  cardOn: { borderWidth: 3, borderColor: C.text },
  cardLabel: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.cream, ...wide(115) },
  check: { position: 'absolute', left: 6, top: 6, backgroundColor: C.text, paddingHorizontal: 6, paddingVertical: 3 },
  checkText: { color: C.bg, fontFamily: F.body, fontWeight: '800', fontSize: FS.xs },
});
