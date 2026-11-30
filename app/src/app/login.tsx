import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Chip, Input, Mono, Row, Serif, TextLink } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { RunnerTrack } from '../components/RunnerTrack';
import { C, F, FS, R, THERMAL_BG, wide as wideFont } from '../lib/theme';

// Connexion Google : affichée seulement une fois activée (Google Cloud + Supabase), sur le web.
const GOOGLE = Platform.OS === 'web' && process.env.EXPO_PUBLIC_GOOGLE === '1';

export default function Login() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 900;
  // Sur grand écran, le titre partage la ligne avec le formulaire (420 px) :
  // on calcule sa taille sur la place qui lui reste (marges 2 x 64 + écart 64),
  // sinon "ENSEMBLE." ne tient pas et se coupe au milieu du mot vers 900-1100 px.
  const pitchWidth = Math.min(width, 1400) - 128 - 64 - 420;
  // Archivo étirée : "ENSEMBLE." fait environ 6,6 fois la taille de la police en largeur
  const big = wide ? Math.min(120, pitchWidth / 6.8) : Math.min(64, (width - 48) / 6.8);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [info, setInfo] = useState<string | null>(null);

  async function submit() {
    setInfo(null);
    if (mode === 'forgot') {
      // Mot de passe oublié : Supabase envoie un lien qui ouvre /nouveau-mot-de-passe
      if (!email.trim().includes('@')) throw new Error('Tape l\'email de ton compte');
      const site = Platform.OS === 'web' ? window.location.origin : 'https://kill-km.netlify.app';
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${site}/nouveau-mot-de-passe` });
      if (error) throw new Error(error.message.includes('rate limit') ? 'Trop de demandes, réessaie dans une heure' : error.message);
      setInfo('Si un compte existe avec cet email, un lien pour changer ton mot de passe vient de partir. Regarde aussi dans les spams.');
      return;
    }
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect' : error.message);
    } else {
      if (pseudo.trim().length < 2) throw new Error('Choisis un pseudo (2 caractères min)');
      if (password.length < 6) throw new Error('Mot de passe : 6 caractères minimum');
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { pseudo: pseudo.trim() } },
      });
      if (error) throw new Error(error.message);
      if (!data.session) setInfo('Compte créé. Valide le lien reçu par email, puis connecte-toi.');
    }
  }

  async function google() {
    const redirectTo = Platform.OS === 'web' ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message.includes('not enabled') ? 'Connexion Google pas encore activée' : error.message);
  }

  return (
    <View style={{ flex: 1, minHeight: height, backgroundColor: C.accent }}>
      {/* Fond : le tartan rouge de la piste, plein écran */}
      {Platform.OS === 'web' ? <div style={{ position: 'fixed', inset: 0, backgroundImage: THERMAL_BG }} /> : null}
      <ScrollView contentContainerStyle={[s.page, wide && s.pageWide, { paddingTop: 40 + insets.top, paddingBottom: 24 + insets.bottom }]}>
        <View style={[s.pitch, wide && { flex: 1 }]}>
          <Text style={s.logo}>KILL KM</Text>
          <Text style={[s.big, { fontSize: big, lineHeight: big * 0.95 }]}>{'Cours.\nEnsemble.\nRépète.'}</Text>
          <Serif size={26} color={C.cream} style={{ marginTop: 18, maxWidth: 480 }}>Tu veux te mettre à courir, mais pas tout seul ? Rejoins un run club près de chez toi, sans pression.</Serif>
          <View style={{ marginTop: 22 }}><RunnerTrack width={Math.min(480, wide ? pitchWidth : width - 48)} /></View>

          {/* Comment ça marche : retour des tests utilisateurs, on comprenait mal le principe avant de s'inscrire */}
          <View style={s.how}>
            {[
              ['1', 'Tu rejoins un club', "Débutant, maman, timide, nouveau dans le coin : tout le monde est bienvenu. Le capitaine t'accepte."],
              ['2', 'Chacun court de son côté', "Tes km se comptent tout seuls depuis ton téléphone. Ils s'ajoutent à ceux du club."],
              ['3', 'Et un jour, on se retrouve', 'Le capitaine propose des sorties pour courir ensemble en vrai. Tu dis oui, ou pas cette fois.'],
            ].map(([n, t, d]) => (
              <View key={n} style={s.step}>
                <Text style={s.stepN}>{n}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.stepT}>{t}</Text>
                  <Serif size={17} color={C.cream}>{d}</Serif>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={[s.form, wide && { width: 420 }]}>
          {GOOGLE ? <Button label="Continuer avec Google" variant="ghost" onPress={google} /> : null}
          {GOOGLE ? (
            <Row style={{ marginVertical: 14, flexWrap: 'nowrap' }}>
              <View style={s.rule} /><Mono>OU PAR EMAIL</Mono><View style={s.rule} />
            </Row>
          ) : null}
          <Row style={{ marginBottom: 16 }}>
            <Chip label="Connexion" active={mode === 'login'} onPress={() => setMode('login')} />
            <Chip label="Créer un compte" active={mode === 'signup'} onPress={() => setMode('signup')} />
          </Row>
          {mode === 'signup' ? <Input label="Pseudo" value={pseudo} onChangeText={setPseudo} placeholder="Ton nom de coureur" /> : null}
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="toi@mail.com" />
          {mode !== 'forgot' ? <Input label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••" /> : (
            <Serif size={17} style={{ marginBottom: 12 }}>Tape l'email de ton compte : on t'envoie un lien pour choisir un nouveau mot de passe.</Serif>
          )}
          <Button label={mode === 'login' ? 'Entrer' : mode === 'signup' ? 'Créer mon compte' : 'Recevoir le lien'} onPress={submit} />
          {info ? <Text style={s.info}>{info}</Text> : null}
          {mode === 'login' ? <View style={{ marginTop: 14 }}><TextLink label="Mot de passe oublié ?" color={C.text} onPress={() => { setInfo(null); setMode('forgot'); }} /></View> : null}
          {mode === 'forgot' ? <View style={{ marginTop: 14 }}><TextLink label="Retour à la connexion" color={C.text} onPress={() => { setInfo(null); setMode('login'); }} /></View> : null}
          <Serif size={17} color={C.accent} style={{ marginTop: 14 }}>Les km comptent, l'allure non.</Serif>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, padding: 24, paddingTop: 40, gap: 28, justifyContent: 'center' },
  pageWide: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 64, gap: 64, maxWidth: 1400, width: '100%', alignSelf: 'center' },
  pitch: {},
  logo: { fontFamily: F.logo, fontWeight: '900', fontSize: FS.lg, letterSpacing: -0.4, color: C.cream, marginBottom: 18, ...wideFont(125) },
  big: { fontFamily: F.display, fontWeight: '900', color: C.cream, textTransform: 'uppercase', letterSpacing: -3, ...wideFont(125) },
  form: { backgroundColor: C.bg, borderRadius: R.card, padding: 22 },
  info: { fontFamily: F.body, fontSize: FS.sm, lineHeight: 21, color: C.khaki, fontWeight: '700', marginTop: 10 },
  rule: { flex: 1, height: 1, backgroundColor: C.soft },
  how: { marginTop: 26, gap: 16, maxWidth: 480 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, color: C.cream, width: 30, ...wideFont(125) },
  stepT: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.cream, textTransform: 'uppercase', marginBottom: 2, ...wideFont(115) },
});
