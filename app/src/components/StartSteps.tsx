// Go Ippo (30/11 soir, retour de Geoffrey) : 1. connecte ton téléphone (tout part de là), 2. trouve ta bande
// (un club, le tien, ou une course ouverte en solo), 3. fais ton premier run. Un vrai bouton par étape, à portée de pouce.
// Historique : premier lancement (audit 30/11, avis testeur « ce n'est pas clair du tout ») :
// 3 étapes cochées toutes seules, en haut de l'accueil. 1. Tes runs remontent (Health Connect), 2. un dossard,
// 3. une secte (facultatif). Retour de Geoffrey : pas de texte barré (on croyait à une erreur), la secte n'est
// pas obligatoire, et le bloc se ferme : tout seul quand 1 et 2 sont faits, ou avec la croix (mémorisé).
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getHealthStatus, HEALTH_SUPPORTED, requestHealthAccess } from '../health';
import { C, F, FS, R, wide } from '../lib/theme';
import { useAuth } from '../lib/auth';
import { rpc } from '../lib/supabase';
import { Button, Icon, Input } from './ui';

type Step = { n: number; city?: boolean; title: string; text: string; done: boolean; cta?: string; go?: () => void; alt?: { label: string; go: () => void } };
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

  // Étape « Ta ville » (retour Max 01/12 : on dit « près de chez toi » sans jamais demander la ville).
  // Affichée seulement quand la base a la colonne home_city (fichier supabase/a-appliquer/ appliqué).
  const { profile, refreshProfile } = useAuth();
  const cityStep = !!profile && 'home_city' in profile;
  const [cityTxt, setCityTxt] = useState('');
  const steps: Step[] = [
    ...(cityStep ? [{
      n: 0, city: true, title: 'La ville que tu représentes', done: !!profile?.home_city || hasSecte, // déjà dans un club : sa ville suffit, on ne redemande pas
      text: 'Celle de ton futur club et de tes potes de course : on te montre ses clubs, ses sorties et son classement. Juste la ville, jamais ton adresse. Tu pourras la changer.',
    }] : []),
    {
      n: 1, title: 'Connecte ton téléphone', done: hasRuns || healthReady,
      text: HEALTH_SUPPORTED
        ? 'Autorise Health Connect une fois : tes courses (Strava, Garmin, Samsung ou l\'appli de ton téléphone) arrivent ici toutes seules.'
        : 'Installe Go Ippo sur ton Android et autorise Health Connect : tes courses arrivent toutes seules, sans rien saisir.',
      cta: HEALTH_SUPPORTED ? 'Connecter Health Connect' : undefined,
      go: HEALTH_SUPPORTED ? () => { requestHealthAccess().then(setHealthReady); } : undefined,
      // sur ordi, rien à connecter ici : on peut passer à l'étape suivante sans rester bloqué
      alt: HEALTH_SUPPORTED ? undefined : { label: 'Je le ferai sur mon téléphone', go: () => setPick(2) },
    },
    {
      n: 2, title: 'Trouve ta bande', done: hasSecte || hasCourse,
      text: 'Rejoins un run club près de chez toi, ou crée le tien. Tu préfères commencer seul ? Prends une course ouverte : on te place dans une équipe.',
      cta: 'Trouver un club', go: () => router.navigate('/secte'),
      alt: { label: 'Plutôt une course ouverte', go: () => router.navigate('/courses') },
    },
    {
      n: 3, title: 'Fais ton premier run', done: hasRuns,
      text: 'Sors courir, même 1 km, à ton rythme. Il apparaît ici, compte pour ta bande, et ta semaine démarre.',
      alt: { label: 'Voir qui court en ce moment', go: () => router.navigate('/courses') },
    },
  ];
  const total = steps.length;
  const left = steps.filter((s) => !s.done).length;
  // les 3 étapes faites : le bloc disparaît tout seul
  if (hidden !== false || left === 0) return null;
  const next = steps.find((s) => !s.done && s.n === pick) ?? steps.find((s) => !s.done)!;
  const hide = () => { setHidden(true); AsyncStorage.setItem(HIDE_KEY, '1').catch(() => {}); };

  return (
    <View style={s.box} accessibilityLabel={`Pour commencer, ${total - left} étape sur ${total} faite`}>
      <View style={s.head}>
        <Text style={s.title}>TON PREMIER PAS <Text style={s.count}>{total - left}/{total}</Text></Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Masquer ce bloc" onPress={hide} hitSlop={10} style={s.close}>
          <Icon name="close" size={18} color={C.dimOnDark} />
        </Pressable>
      </View>
      {steps.map((st) => {
        const current = st === next;
        return (
          <Pressable key={st.n} accessibilityRole="button" accessibilityLabel={`${st.title}${st.done ? ', fait' : ''}`}
            onPress={st.done || current ? undefined : () => setPick(st.n)} style={[s.step, current && s.stepOn]}>
            <View style={[s.num, st.done && { backgroundColor: C.khaki, borderColor: C.khaki }, current && { backgroundColor: C.accent, borderColor: C.accent }]}>
              {st.done ? <Icon name="check" size={16} color={C.cream} /> : <Text style={[s.numText, current && { color: C.cream }]}>{steps.indexOf(st) + 1}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.stepTitle, st.done && { color: C.dimOnDark }]}>
                {st.title}
              </Text>
              {st.done ? <Text style={s.doneText}>FAIT</Text> : null}
              {current ? <Text style={s.stepText}>{st.text}</Text> : null}
              {current && st.city ? (
                <View style={{ marginTop: 12 }}>
                  <Input value={cityTxt} onChangeText={setCityTxt} placeholder="Ex : Gentilly, Paris, Lyon" autoCapitalize="words"
                    accessibilityLabel="Ta ville" style={{ backgroundColor: C.cream, color: C.ink }} />
                  <Button label="C'est ma ville" color={C.accent} small style={{ alignSelf: 'flex-start' }} disabled={cityTxt.trim().length < 2}
                    onPress={async () => { await rpc('set_home_city', { p_city: cityTxt.trim() }); await refreshProfile(); }} />
                </View>
              ) : null}
              {current && st.cta && st.go ? <Button label={st.cta} color={C.accent} small style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={st.go} /> : null}
              {current && st.alt ? <Text style={s.cta} onPress={st.alt.go} accessibilityRole="link">{st.alt.label}</Text> : null}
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
  cta: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.cream, marginTop: 12, textDecorationLine: 'underline' },
});
