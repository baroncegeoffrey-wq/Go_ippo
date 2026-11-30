// Admin : les réponses au questionnaire, comptées question par question (barres), puis les réponses libres.
// Pour ajuster l'appli d'après les vrais besoins (méthode conseillée par le formateur le 30/11).
import { StyleSheet, Text, View } from 'react-native';
import { BackButton, Empty, ErrorText, Loading, Mono, Screen, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/data';
import { dateTime } from '../lib/format';
import { QUESTIONS } from '../lib/questionnaire';
import { supabase } from '../lib/supabase';
import { C, F, FS, R } from '../lib/theme';

type Row = { id: string; answers: Record<string, string | string[]>; contact: string | null; source: string | null; created_at: string };

export default function AdminQuestionnaire() {
  const { isAdmin } = useAuth();
  const { data, loading, error } = useLoad(async () => {
    const { data: rows, error: e } = await supabase.from('interviews').select('*').order('created_at', { ascending: false }).limit(1000);
    if (e) throw new Error(e.message);
    return (rows ?? []) as Row[];
  });
  if (!isAdmin) return <Screen><BackButton /><Empty>Réservé à l'admin.</Empty></Screen>;
  const rows = data ?? [];

  return (
    <Screen>
      <BackButton to="/compte" />
      <View style={{ paddingTop: 12 }}>
        <Title>Questionnaire</Title>
        <Mono style={{ marginTop: 6, marginBottom: 6 }}>{rows.length} réponse{rows.length > 1 ? 's' : ''}{rows.filter((r) => r.contact).length ? `, dont ${rows.filter((r) => r.contact).length} à recontacter` : ''}</Mono>
        <Text style={s.help}>Lien à partager : go-ippo.netlify.app/questionnaire (ajoute ?src=insta, ?src=club… pour savoir d'où viennent les réponses).</Text>
      </View>
      {loading ? <Loading /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {!loading && rows.length === 0 ? <Empty>Pas encore de réponse. Partage le lien !</Empty> : null}

      {rows.length > 0 ? QUESTIONS.map((q) => (
        <View key={q.id} style={s.block}>
          <Text style={s.q}>{q.title}</Text>
          {q.kind === 'text' ? (
            rows.map((r) => String(r.answers[q.id] ?? '').trim()).filter(Boolean).slice(0, 40).map((t, i) => <Text key={i} style={s.quote}>« {t} »</Text>)
          ) : q.options.map((opt) => {
            const n = rows.filter((r) => { const v = r.answers[q.id]; return Array.isArray(v) ? v.includes(opt) : v === opt; }).length;
            const pct = Math.round((n / rows.length) * 100);
            return (
              <View key={opt} style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={s.opt}>{opt}</Text>
                  <Text style={s.n}>{n} ({pct} %)</Text>
                </View>
                <View style={s.bar}><View style={[s.fill, { width: `${pct}%` }]} /></View>
              </View>
            );
          })}
        </View>
      )) : null}

      {rows.some((r) => r.contact) ? (
        <View style={s.block}>
          <Text style={s.q}>À recontacter pour un test</Text>
          {rows.filter((r) => r.contact).map((r) => <Text key={r.id} style={s.opt}>{r.contact} · {dateTime(r.created_at)}{r.source ? ` · ${r.source}` : ''}</Text>)}
        </View>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  help: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, marginBottom: 14 },
  block: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, marginBottom: 14 },
  q: { fontFamily: F.body, fontWeight: '800', fontSize: FS.md, color: C.text, marginBottom: 4 },
  opt: { fontFamily: F.body, fontSize: FS.sm, color: C.text, flex: 1 },
  n: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text },
  bar: { height: 8, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden', marginTop: 4 },
  fill: { height: 8, borderRadius: R.pill, backgroundColor: C.accent },
  quote: { fontFamily: F.body, fontSize: FS.sm, color: C.text, marginTop: 8, fontStyle: 'italic' },
});
