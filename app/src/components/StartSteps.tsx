// Premier lancement (audit 30/11, avis testeur « ce n'est pas clair du tout ») :
// 3 étapes cochées toutes seules, en haut de l'accueil. 1. Tes runs remontent (Health Connect), 2. un dossard,
// 3. une secte (facultatif). Retour de Geoffrey : pas de texte barré (on croyait à une erreur), la secte n'est
// pas obligatoire, et le bloc se ferme : tout seul quand 1 et 2 sont faits, ou avec la croix (mémorisé).
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getHealthStatus, HEALTH_SUPPORTED, requestHealthAccess } from '../health';
import { C, F, FS, R, wide } from '../lib/theme';
import { Icon } from './ui';

type Step = { n: number; title: string; text: string; done: boolean; cta?: string; go?: () => void; optional?: boolean };
const HIDE_KEY = 'kk.startSteps.hidden';

export function StartSteps({ hasRuns, hasCourse, hasSecte }: { hasRuns: boolean; hasCourse: boolean; hasSecte: boolean }) {
  const [healthReady, setHealthReady] = useState(false);
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => { AsyncStorage.getItem(HIDE_KEY).then((v) => setHidden(v === '1')).catch(() => setHidden(false)); }, []);
  useEffect(() => {
    if (!HEALTH_SUPPORTED) return;
    getHealthStatus().then((s) => setHealthReady(s === 'pret')).catch(() => {});
  }, []);

  const steps: Step[] = [
    {
      n: 1, title: 'Tes runs remontent seuls', done: hasRuns || healthReady,
      text: HEALTH_SUPPORTED
        ? 'Autorise Health Connect : Strava, Garmin ou ton appli habituelle envoient tes courses ici, sans rien saisir.'
        : 'Installe Kill KM sur ton Android : via Health Connect, tes courses Strava, Garmin ou Samsung remontent toutes seules.',
      cta: HEALTH_SUPPORTED ? 'Connecter Health Connect' : undefined,
      go: HEALTH_SUPPORTED ? () => { requestHealthAccess().then(setHealthReady); } : undefined,
    },
    {
      n: 2, title: 'Prends un dossard', done: hasCourse,
      text: 'Rejoins une course : les équipes sont tirées au sort au départ, l\'équipe qui fait le plus de km gagne.',
      cta: 'Trouver une course', go: () => router.navigate('/courses'),
    },
    {
      n: 3, title: 'Rejoins un club', done: hasSecte, optional: true,
      text: 'Ton club : courses internes entre vous, défis entre clubs contre les autres clubs chaque lundi.',
      cta: 'Trouver mon club', go: () => router.navigate('/secte'),
    },
  ];
  const left = steps.filter((s) => !s.done).length;
  // les 2 étapes obligatoires faites : le bloc disparaît, la secte reste un choix
  if (hidden !== false || left === 0 || (steps[0].done && steps[1].done)) return null;
  const next = steps.find((s) => !s.done && s.n === pick) ?? steps.find((s) => !s.done)!;
  const hide = () => { setHidden(true); AsyncStorage.setItem(HIDE_KEY, '1').catch(() => {}); };

  return (
    <View style={s.box} accessibilityLabel={`Pour commencer, ${3 - left} étape sur 3 faite`}>
      <View style={s.head}>
        <Text style={s.title}>POUR BIEN DÉMARRER <Text style={s.count}>{3 - left}/3</Text></Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Masquer ce bloc" onPress={hide} hitSlop={10} style={s.close}>
          <Icon name="close" size={18} color={C.dimOnDark} />
        </Pressable>
      </View>
      {steps.map((st) => {
        const current = st === next;
        return (
          <Pressable key={st.n} accessibilityRole="button" accessibilityLabel={`${st.title}${st.done ? ', fait' : ''}`}
            onPress={st.done ? undefined : current ? st.go : () => setPick(st.n)} style={[s.step, current && s.stepOn]}>
            <View style={[s.num, st.done && { backgroundColor: C.khaki, borderColor: C.khaki }, current && { backgroundColor: C.accent, borderColor: C.accent }]}>
              {st.done ? <Icon name="check" size={16} color={C.cream} /> : <Text style={[s.numText, current && { color: C.cream }]}>{st.n}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.stepTitle, st.done && { color: C.dimOnDark }]}>
                {st.title}{st.optional && !st.done ? <Text style={s.opt}>  facultatif</Text> : null}
              </Text>
              {st.done ? <Text style={s.doneText}>FAIT</Text> : null}
              {current ? <Text style={s.stepText}>{st.text}</Text> : null}
              {current && st.cta ? <Text style={s.cta}>{st.cta.toUpperCase()}</Text> : null}
            </View>
            {!st.done && !current ? <Icon name="chevron-right" size={18} color={C.dimOnDark} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: C.dark, borderRadius: R.card, padding: 16, marginBottom: 22, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, ...wide(120) },
  count: { fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.accent, ...wide(120) },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: R.sq, minHeight: 48 },
  stepOn: { backgroundColor: C.darkLine },
  num: { width: 28, height: 28, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.dimOnDark, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.dimOnDark },
  stepTitle: { fontFamily: F.body, fontWeight: '800', fontSize: FS.md, color: C.cream, marginTop: 3 },
  stepText: { fontFamily: F.body, fontSize: FS.sm, lineHeight: 21, color: C.dimOnDark, marginTop: 4 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  opt: { fontFamily: F.body, fontWeight: '600', fontSize: FS.xs, color: C.dimOnDark },
  doneText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.ok, marginTop: 2, letterSpacing: 0.4, ...wide(115) },
  cta: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.accent, marginTop: 10, letterSpacing: 0.4, ...wide(115) },
});
