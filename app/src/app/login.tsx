import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { Button, Chip, Input, Mono, Row, Serif, TextLink } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { C, F, FS, R, THERMAL_BG, wide as wideFont } from '../lib/theme';

// Connexion Google : affichée seulement une fois activée (Google Cloud + Supabase), sur le web.
const GOOGLE = Platform.OS === 'web' && process.env.EXPO_PUBLIC_GOOGLE === '1';

// Page d'entrée (retour des tests du 30/11 : « je ne savais pas où cliquer »).
// 1 écran = 1 choix : d'abord la vidéo et un seul gros bouton, puis le principe en 3 étapes, puis le formulaire.
// Vidéos (Pexels, libres de droit) servies par le site web seulement (app/public/media) : l'appli Android garde le tartan.
const WEB = Platform.OS === 'web';

/** Vidéo du web (balise <video>) : muette, lue en ligne ; `once` = lue une fois puis figée sur la dernière image */
function Clip({ src, poster, once, style, onEnd }: { src: string; poster?: string; once?: boolean; style?: object; onEnd?: () => void }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    // mouvement réduit demandé par le système : on montre directement l'image finale
    if (once && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { v.currentTime = 999; onEnd?.(); return; }
    // lecture refusée (économie de données, navigateur strict) : on montre tout de suite la suite
    v.play().catch(() => onEnd?.());
  }, [once]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!WEB) return null;
  return <video ref={ref} src={src} poster={poster} muted playsInline autoPlay loop={!once} preload={once ? 'auto' : 'metadata'} onEnded={onEnd} onError={onEnd}
    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...style }} />;
}

/** Apparition façon pub : fondu + petite montée, quand `show` passe à vrai */
function Reveal({ show, children, delay = 0 }: { show: boolean; children: React.ReactNode; delay?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (show) Animated.timing(a, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: !WEB }).start();
  }, [show, a, delay]);
  return <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>{children}</Animated.View>;
}

export default function Login() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 900;
  const [stage, setStage] = useState<'hero' | 'form'>('hero');
  // vidéo finie (arrêt sur la chaussure) : le texte apparaît ligne par ligne, puis les boutons.
  // Filet : au bout de 9 s, ou tout de suite sur l'appli Android (pas de vidéo), on montre tout.
  const [ended, setEnded] = useState(!WEB);
  useEffect(() => { const t = setTimeout(() => setEnded(true), 9000); return () => clearTimeout(t); }, []);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const howY = useRef(0);
  const formY = useRef(0);
  // aller à un endroit de la page : sur le web, c'est la fenêtre qui défile (la ScrollView ne suffit pas)
  const goTo = (y: number) => {
    scroller.current?.scrollTo({ y, animated: true });
    if (WEB && typeof window !== 'undefined') window.scrollTo({ top: y, behavior: 'smooth' });
  };
  // touche Entrée dans un champ = même effet que le bouton (retour Max 01/12)
  const fire = useRef<(() => void) | null>(null);
  const enter = { onSubmitEditing: () => fire.current?.(), returnKeyType: 'go' as const };
  const open = (m: 'login' | 'signup') => { setInfo(null); setMode(m); setStage('form'); };
  // « Je me lance » ou « J'ai déjà un compte », même tout en bas de la page : on remonte jusqu'au formulaire
  useEffect(() => {
    if (stage !== 'form') return;
    const t = setTimeout(() => goTo(Math.max(0, formY.current - 16)), 60);
    return () => clearTimeout(t);
  }, [stage, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  // la police étirée du site fait environ 0,9 fois sa taille par lettre : « PREMIER » doit tenir sur une ligne
  const big = wide ? Math.min(96, width / 15) : Math.min(60, (width - 40) / 8.5);

  async function submit() {
    setInfo(null);
    if (mode === 'forgot') {
      // Mot de passe oublié : Supabase envoie un lien qui ouvre /nouveau-mot-de-passe
      if (!email.trim().includes('@')) throw new Error('Tape l\'email de ton compte');
      const site = WEB ? window.location.origin : 'https://go-ippo.netlify.app';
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
      if (error) {
        // l'email a déjà un compte (test du 01/12 : on était sur « Créer » au lieu de « Me connecter ») :
        // on bascule sur la connexion et on essaie tout de suite avec ce qui a été tapé
        if (/already registered|already exists/i.test(error.message)) {
          setMode('login');
          const r = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (r.error) throw new Error('Cet email a déjà un compte. Tape ton mot de passe et clique « Entrer ».');
          return;
        }
        throw new Error(error.message);
      }
      if (!data.session) setInfo('Compte créé. Valide le lien reçu par email, puis connecte-toi.');
    }
  }

  async function google() {
    const redirectTo = WEB ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message.includes('not enabled') ? 'Connexion Google pas encore activée' : error.message);
  }

  const cta = (how = true) => (
    <View style={{ gap: 14, width: '100%', maxWidth: 420 }}>
      <Button label="Je me lance" tone="onDark" onPress={() => open('signup')} />
      <Row style={{ justifyContent: how ? 'space-between' : 'center' }}>
        <TextLink label="J'ai déjà un compte" color={C.cream} onPress={() => open('login')} />
        {how ? <TextLink label="Comment ça marche ?" color={C.cream} onPress={() => goTo(howY.current)} /> : null}
      </Row>
    </View>
  );

  const form = (
    <View style={[s.form, { width: '100%', maxWidth: 420 }]}>
      {mode !== 'forgot' ? (
        <View style={s.switch} accessibilityRole="tablist">
          {(['login', 'signup'] as const).map((m) => (
            <Text key={m} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} onPress={() => { setInfo(null); setMode(m); }}
              style={[s.switchItem, mode === m && s.switchOn]}>{m === 'login' ? "J'ai un compte" : 'Je crée mon compte'}</Text>
          ))}
        </View>
      ) : null}
      <Text style={s.formTitle}>{mode === 'signup' ? 'Bienvenue au club' : mode === 'login' ? 'Content de te revoir' : 'Mot de passe oublié'}</Text>
      {GOOGLE ? <Button label="Continuer avec Google" variant="ghost" onPress={google} /> : null}
      {GOOGLE ? (
        <Row style={{ marginVertical: 14, flexWrap: 'nowrap' }}>
          <View style={s.rule} /><Mono>OU PAR EMAIL</Mono><View style={s.rule} />
        </Row>
      ) : null}
      {mode === 'signup' ? <Input label="Pseudo" value={pseudo} onChangeText={setPseudo} placeholder="Ton prénom ou un surnom" {...enter} /> : null}
      <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="toi@mail.com" {...enter} />
      {mode !== 'forgot' ? <Input label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••" {...enter} /> : (
        <Serif size={17} style={{ marginBottom: 12 }}>Tape l'email de ton compte : on t'envoie un lien pour choisir un nouveau mot de passe.</Serif>
      )}
      <Button label={mode === 'login' ? 'Entrer' : mode === 'signup' ? 'Créer mon compte' : 'Recevoir le lien'} onPress={submit} fireRef={fire} />
      {info ? <Text style={s.info}>{info}</Text> : null}
      <View style={{ marginTop: 16, gap: 12 }}>
        {mode === 'signup' ? <TextLink label="J'ai déjà un compte" color={C.text} onPress={() => { setInfo(null); setMode('login'); }} /> : null}
        {mode === 'login' ? <TextLink label="Pas encore de compte ? Je me lance" color={C.text} onPress={() => { setInfo(null); setMode('signup'); }} /> : null}
        {mode === 'login' ? <TextLink label="Mot de passe oublié ?" color={C.text} onPress={() => { setInfo(null); setMode('forgot'); }} /> : null}
        {mode === 'forgot' ? <TextLink label="Retour à la connexion" color={C.text} onPress={() => { setInfo(null); setMode('login'); }} /> : null}
        <TextLink label="Retour" color={C.dim} onPress={() => setStage('hero')} />
      </View>
    </View>
  );

  const heroH = Math.max(height, 560);

  return (
    <View style={{ flex: 1, minHeight: height, backgroundColor: C.dark }}>
      <ScrollView ref={scroller} contentContainerStyle={{ flexGrow: 1 }}>
        {/* ---- Écran 1 : le premier pas, plein écran comme une pub. Le coureur arrive, arrêt sur la chaussure,
             puis le texte apparaît et seulement après, ce qu'il faut faire ---- */}
        <View style={{ minHeight: heroH, justifyContent: 'flex-end' }}>
          {WEB ? (
            <View style={StyleSheet.absoluteFill}><Clip src={wide ? '/media/premier-pas-hd.mp4' : '/media/premier-pas.mp4'} once onEnd={() => setEnded(true)} style={{ objectPosition: '50% 42%' }} /></View>
          ) : <View style={[StyleSheet.absoluteFill, { backgroundColor: C.accent }]} />}
          {/* voile sombre en haut (logo) et en bas (texte) : lisible sur le ciel comme sur la piste */}
          {WEB ? <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(20,18,16,0.5) 0%, rgba(20,18,16,0) 20%, rgba(20,18,16,0) 42%, rgba(20,18,16,0.88) 80%)' }} /> : null}
          {/* grand écran : voile aussi à gauche, le texte est à gauche et la chaussure au centre */}
          {WEB && wide ? <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(20,18,16,0.7) 0%, rgba(20,18,16,0) 55%)' }} /> : null}
          <View style={{ position: 'absolute', top: 20 + insets.top, left: wide ? 48 : 20 }}><Text style={[s.logo, { marginBottom: 0 }]}>GO IPPO</Text></View>
          <View onLayout={(e) => { formY.current = e.nativeEvent.layout.y; }} style={{ padding: wide ? 48 : 20, paddingBottom: (wide ? 56 : 28) + insets.bottom, gap: 24, maxWidth: wide ? 760 : undefined }}>
            {/* formulaire ouvert : on enlève le titre, il chargeait l'écran */}
            {stage === 'hero' ? (
              <View>
                <Reveal show={ended}><Text style={[s.big, { fontSize: big, lineHeight: big * 0.95 }]}>Fais ton</Text></Reveal>
                <Reveal show={ended} delay={350}><Text style={[s.big, { fontSize: big, lineHeight: big * 0.95 }]}>premier pas.</Text></Reveal>
                <Reveal show={ended} delay={900}><Serif size={wide ? 32 : 24} color={C.cream} style={{ marginTop: 10 }}>Pas tout seul.</Serif></Reveal>
              </View>
            ) : null}
            {stage === 'hero' ? <Reveal show={ended} delay={1500}>{cta()}</Reveal> : form}
          </View>
        </View>

        {/* ---- Le principe en 3 étapes ---- */}
        <View style={[s.how, { paddingBottom: 48 + insets.bottom }]} onLayout={(e) => { howY.current = e.nativeEvent.layout.y; }}>
          {WEB ? <div style={{ position: 'absolute', inset: 0, backgroundImage: THERMAL_BG }} /> : null}
          <Text style={s.howTitle}>Comment ça marche</Text>
          <View style={[s.steps, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <Step n="1" t="Rejoins un club" d="Près de chez toi, ou crée le tien. Débutant, parent, timide, nouveau dans le coin : tout le monde est bienvenu. Envie de commencer seul ? Les courses ouvertes te placent dans une équipe équilibrée." wide={wide} />
            <Step n="2" t="Cours à ton rythme" d="Quand tu veux, à ton rythme. Tes km se comptent tout seuls depuis ton téléphone et s'ajoutent à ceux du club. Les km comptent, l'allure non." clip="/media/chacun-son-rythme.mp4" poster="/media/chacun-son-rythme.jpg" wide={wide} />
            <Step n="3" t="Retrouvez-vous" d="Vous faites connaissance dans le chat. Puis le capitaine propose une sortie pour courir ensemble en vrai : tu dis « Je viens » ou « Pas cette fois »." clip="/media/ensemble.mp4" poster="/media/ensemble.jpg" wide={wide} />
          </View>
          {/* pourquoi des classements dans une appli douce : on le dit franchement (retour de Geoffrey 30/11) */}
          <View style={s.fun}>
            <Text style={s.funTitle}>Un peu de jeu, beaucoup de plaisir</Text>
            <Serif size={19} color={C.ink}>On aime courir, pas se comparer. Mais un petit défi, ça booste : chaque semaine, les clubs peuvent se défier sur les km cumulés, et chaque quartier a sa légende. Pour le fun et pour se motiver. Ici, ce sont les km qui comptent, jamais l'allure.</Serif>
          </View>
          {/* ce qu'il y a dans l'appli avant même de s'inscrire (retour Max 01/12 : « les gens aiment savoir ») */}
          <View style={[s.fun, { marginTop: 14 }]}>
            <Text style={s.funTitle}>Dans l'appli</Text>
            {[
              ['Tes km', 'comptés tout seuls depuis ton appli de course habituelle, ajoutés à ceux de ton club.'],
              ['Ton club', 'un chat pour faire connaissance et les sorties proposées par le capitaine.'],
              ['Les défis', 'club contre club sur une semaine, pour le fun.'],
              ['Les courses ouvertes', 'pas encore de club ? On te place dans une équipe équilibrée.'],
              ['Ton quartier', 'le classement local : qui fait le plus de km près de chez toi.'],
            ].map(([k, v]) => (
              <Text key={k} style={s.inApp}><Text style={{ fontWeight: '900' }}>{k} : </Text>{v}</Text>
            ))}
          </View>
          <View style={{ alignItems: 'center', marginTop: 36 }}>{cta(false)}</View>
        </View>
      </ScrollView>
    </View>
  );
}

function Step({ n, t, d, clip, poster, wide }: { n: string; t: string; d: string; clip?: string; poster?: string; wide: boolean }) {
  return (
    <View style={[s.step, wide && { flex: 1 }]}>
      {clip && WEB ? <View style={s.clip}><Clip src={clip} poster={poster} /></View> : null}
      {!clip ? (
        <View style={[s.clip, s.kanji]}>
          <Text style={s.kanjiBig}>一歩</Text>
          <Text style={s.kanjiSub}>IPPO</Text>
          <Serif size={20} color={C.ink} style={{ textAlign: 'center', marginTop: 6 }}>« un pas », en japonais.{'\n'}Le tien, c'est maintenant.</Serif>
        </View>
      ) : null}
      <Row style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Text style={s.stepN}>{n}</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.stepT} numberOfLines={1}>{t}</Text>
          <Serif size={18} color={C.cream}>{d}</Serif>
        </View>
      </Row>
    </View>
  );
}

const s = StyleSheet.create({
  logo: { fontFamily: F.logo, fontWeight: '900', fontSize: FS.lg, letterSpacing: -0.4, color: C.cream, marginBottom: 18, ...wideFont(125) },
  big: { fontFamily: F.display, fontWeight: '900', color: C.cream, textTransform: 'uppercase', letterSpacing: -2, ...wideFont(125) },
  switch: { flexDirection: 'row', backgroundColor: C.panel2, borderRadius: R.pill, padding: 4, marginBottom: 16 },
  switchItem: { flex: 1, textAlign: 'center', paddingVertical: 10, borderRadius: R.pill, fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.dim, overflow: 'hidden' },
  switchOn: { backgroundColor: C.text, color: C.bg },
  form: { backgroundColor: C.bg, borderRadius: R.card, padding: 22 },
  formTitle: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.text, textTransform: 'uppercase', marginBottom: 14, ...wideFont(115) },
  info: { fontFamily: F.body, fontSize: FS.sm, lineHeight: 21, color: C.khaki, fontWeight: '700', marginTop: 10 },
  rule: { flex: 1, height: 1, backgroundColor: C.soft },
  how: { backgroundColor: C.accent, paddingHorizontal: 20, paddingTop: 44, overflow: 'hidden' },
  howTitle: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, color: C.cream, textTransform: 'uppercase', marginBottom: 26, textAlign: 'center', ...wideFont(125) },
  steps: { gap: 32, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  step: { gap: 14 },
  clip: { width: '100%', aspectRatio: 4 / 5, borderRadius: R.card, overflow: 'hidden', backgroundColor: C.dark },
  kanji: { backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', padding: 20 },
  kanjiBig: { fontSize: 120, lineHeight: 140, color: C.accent, fontWeight: '900' },
  kanjiSub: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.ink, letterSpacing: 6, ...wideFont(125) },
  fun: { backgroundColor: C.cream, borderRadius: R.card, padding: 20, marginTop: 32, maxWidth: 760, width: '100%', alignSelf: 'center', gap: 8 },
  inApp: { fontFamily: F.body, fontSize: FS.sm, lineHeight: 22, color: C.ink },
  funTitle: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.accent, textTransform: 'uppercase', ...wideFont(115) },
  stepN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, color: C.cream, width: 30, ...wideFont(125) },
  stepT: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.cream, textTransform: 'uppercase', marginBottom: 4, ...wideFont(115) },
});
