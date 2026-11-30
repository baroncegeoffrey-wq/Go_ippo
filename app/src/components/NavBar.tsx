// Barre de navigation du bas, DA Piste : fond encre, onglet actif en blanc avec un trait rouge au-dessus.
import { router, usePathname } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { C, F, FS, wide } from '../lib/theme';

/** Hauteur de la barre d'onglets (pour poser quelque chose juste au-dessus, ex. la recherche de ville) */
export function useNavHeight() {
  const insets = useSafeAreaInsets();
  return 8 + 48 + navBottom(insets.bottom);
}
const navBottom = (inset: number) => (Platform.OS === 'web' ? 22 : Math.max(inset, 8) + 6);

export function NavBar() {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { session } = useAuth();
  const me = session?.user.id;

  // "Profil" ouvre ton profil public ; les réglages (/compte) sont rangés dedans.
  const tabs = [
    { href: '/', label: 'Accueil', match: (p: string) => p === '/' || p === '/run' },
    { href: '/courses', label: 'Courses', match: (p: string) => p.startsWith('/courses') || p.startsWith('/course/') },
    { href: '/secteurs', label: 'Quartiers', match: (p: string) => p.startsWith('/secteurs') },
    { href: '/secte', label: 'Club', match: (p: string) => p === '/secte' || p.startsWith('/secte/') || p.startsWith('/secte-') },
    { href: me ? `/profil/${me}` : '/compte', label: 'Profil', match: (p: string) => p === `/profil/${me}` || p.startsWith('/compte') },
  ];

  return (
    <View style={[s.bar, { paddingBottom: navBottom(insets.bottom) }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.match(path);
        return (
          <Pressable
            // @ts-expect-error dataSet existe sur le web
            dataSet={{ kk: 'tab' }} key={t.label} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: active }}
            onPress={() => router.navigate(t.href as never)} style={s.tab}
          >
            <View style={[s.tick, active && { backgroundColor: C.accent }]} />
            <Text numberOfLines={1} style={[s.label, active && { color: C.white, fontWeight: '800' }]}>{t.label.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.dark, paddingTop: 8, paddingHorizontal: 6 },
  tab: { flex: 1, flexBasis: 0, maxWidth: 140, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 56, paddingHorizontal: 2 },
  tick: { width: 18, height: 3, backgroundColor: 'transparent' },
  label: { color: C.dimOnDark, fontFamily: F.body, fontWeight: '700', fontSize: FS.xs - 1, letterSpacing: 0.2, ...wide(100) },
});
