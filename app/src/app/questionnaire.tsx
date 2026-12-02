// Questionnaire public (sans compte) pour les interviews de personas : 1 question par écran, gros boutons,
// « Suivant » en bas sous le pouce, barre de progression en haut. 2 minutes. Les réponses vont dans `interviews`.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Serif } from '../components/ui';
import { QUESTIONS } from '../lib/questionnaire';
import { errMsg, supabase } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';

type Answers = Record<string, string | string[]>;

export default function Questionnaire() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [step, setStep] = useState(-1); // -1 = accueil, QUESTIONS.length = contact, +1 = merci
  const [a, setA] = useState<Answers>({});
  const [contact, setContact] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const total = QUESTIONS.length;
  const q = step >= 0 && step < total ? QUESTIONS[step] : null;
  const answered = q ? (q.kind === 'text' ? q.optional || String(a[q.id] ?? '').trim().length > 0 : q.kind === 'many' ? ((a[q.id] as string[]) ?? []).length > 0 : !!a[q.id]) : true;

  const pick = (opt: string) => {
    if (!q || q.kind === 'text') return;
    if (q.kind === 'one') { setA({ ...a, [q.id]: opt }); return; }
    const cur = (a[q.id] as string[]) ?? [];
    setA({ ...a, [q.id]: cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt] });
  };

  async function send() {
    setErr(null); setSending(true);
    try {
      const source = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('src') : null;
      const { error } = await supabase.rpc('submit_interview', { p_answers: a, p_contact: contact.trim() || null, p_source: source });
      if (error) throw new Error(error.message);
      setStep(total + 1);
    } catch (e) { setErr(errMsg(e)); } finally { setSending(false); }
  }

  return (
    <View style={{ flex: 1, minHeight: height, backgroundColor: C.bg }}>
      {/* progression */}
      {step >= 0 && step <= total ? (
        <View style={[s.top, { paddingTop: 14 + insets.top }]}>
          <Text style={s.logo}>GO IPPO</Text>
          <View style={s.bar}><View style={[s.fill, { width: `${Math.round(((step + 1) / (total + 1)) * 100)}%` }]} /></View>
          <Text style={s.count}>{Math.min(step + 1, total + 1)} / {total + 1}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 22, paddingBottom: 140 + insets.bottom, maxWidth: 620, width: '100%', alignSelf: 'center' }}>
        {step === -1 ? (
          <View style={{ paddingTop: 40 + insets.top, gap: 18 }}>
            <Text style={s.logo}>GO IPPO</Text>
            <Text style={s.big}>Toi et la course à pied</Text>
            <Serif size={22}>2 minutes, onze questions, anonyme. On construit une appli pour se mettre à courir sans être seul et sans pression : tes réponses décident de ce qu'on fait ensuite.</Serif>
            <Serif size={18} color={C.dim}>Que tu coures tous les jours ou jamais, ton avis compte autant.</Serif>
          </View>
        ) : null}

        {q ? (
          <View style={{ gap: 14, paddingTop: 8 }}>
            <Text style={s.title}>{q.title}</Text>
            {q.help ? <Text style={s.help}>{q.help}</Text> : null}
            {q.kind === 'text' ? (
              <TextInput value={String(a[q.id] ?? '')} onChangeText={(t) => setA({ ...a, [q.id]: t.slice(0, 600) })} placeholder={q.placeholder}
                placeholderTextColor={C.dim} multiline style={s.input} accessibilityLabel={q.title} />
            ) : q.options.map((opt) => {
              const on = q.kind === 'one' ? a[q.id] === opt : ((a[q.id] as string[]) ?? []).includes(opt);
              return (
                <Pressable key={opt} onPress={() => pick(opt)} accessibilityRole={q.kind === 'one' ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }}
                  style={({ pressed }) => [s.opt, on && s.optOn, pressed && { opacity: 0.7 }]}>
                  <View style={[s.mark, q.kind === 'one' && { borderRadius: R.pill }, on && s.markOn]}>{on ? <Text style={s.tick}>✓</Text> : null}</View>
                  <Text style={[s.optText, on && { color: C.cream }]}>{opt}</Text>
                </Pressable>
              );
            })}
            {q.kind === 'text' && q.optional ? <Text style={s.help}>Facultatif : tu peux passer.</Text> : null}
          </View>
        ) : null}

        {step === total ? (
          <View style={{ gap: 14, paddingTop: 8 }}>
            <Text style={s.title}>On peut te recontacter pour tester Go Ippo ?</Text>
            <Text style={s.help}>Facultatif. Ton email ou ton numéro sert seulement à te proposer un test, jamais à autre chose.</Text>
            <TextInput value={contact} onChangeText={(t) => setContact(t.slice(0, 120))} placeholder="toi@mail.com" placeholderTextColor={C.dim}
              autoCapitalize="none" style={[s.input, { minHeight: 56 }]} accessibilityLabel="Contact, facultatif" />
            {err ? <Text style={s.err}>{err}</Text> : null}
          </View>
        ) : null}

        {step === total + 1 ? (
          <View style={{ paddingTop: 80 + insets.top, gap: 18 }}>
            <Text style={s.logo}>GO IPPO</Text>
            <Text style={s.big}>Merci !</Text>
            <Serif size={22}>Tes réponses sont bien arrivées. Partage le questionnaire à un ami qui court, ou qui aimerait s'y mettre : plus on a de réponses, mieux l'appli sera faite.</Serif>
          </View>
        ) : null}
      </ScrollView>

      {/* actions en bas, à portée de pouce */}
      {step <= total ? (
        <View style={[s.bottom, { paddingBottom: 16 + insets.bottom }]}>
          <View style={{ flexDirection: 'row', gap: 10, maxWidth: 620, width: '100%', alignSelf: 'center' }}>
            {step >= 0 ? <Button label="Retour" variant="ghost" style={{ flex: 1 }} onPress={() => setStep(step - 1)} /> : null}
            {step === -1 ? <Button label="C'est parti" color={C.accent} style={{ flex: 2 }} onPress={() => setStep(0)} /> : null}
            {q ? <Button label={q.kind === 'text' && q.optional && !String(a[q.id] ?? '').trim() ? 'Passer' : 'Suivant'} color={C.accent} style={{ flex: 2 }} disabled={!answered} onPress={() => setStep(step + 1)} /> : null}
            {step === total ? <Button label={sending ? 'Envoi…' : 'Envoyer'} color={C.accent} style={{ flex: 2 }} disabled={sending} onPress={send} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingBottom: 12, maxWidth: 664, width: '100%', alignSelf: 'center' },
  logo: { fontFamily: F.logo, fontWeight: '900', fontSize: FS.md, color: C.text, ...wide(125) },
  bar: { flex: 1, height: 8, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: R.pill, backgroundColor: C.accent },
  count: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.dim },
  big: { fontFamily: F.display, fontWeight: '900', fontSize: FS.hero, lineHeight: FS.hero, color: C.text, textTransform: 'uppercase', letterSpacing: -1, ...wide(125) },
  title: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, lineHeight: 34, color: C.text, ...wide(115) },
  help: { fontFamily: F.body, fontSize: FS.sm, color: C.dim },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12, borderRadius: R.card, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.panel },
  optOn: { backgroundColor: C.dark, borderColor: C.accent },
  optText: { flex: 1, fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text },
  mark: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.dim, alignItems: 'center', justifyContent: 'center' },
  markOn: { backgroundColor: C.accent, borderColor: C.accent },
  tick: { color: C.cream, fontWeight: '900', fontSize: FS.sm },
  input: { minHeight: 120, borderRadius: R.card, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.panel, padding: 14, fontFamily: F.body, fontSize: FS.md, color: C.text, textAlignVertical: 'top' },
  err: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.danger },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 22, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
});
