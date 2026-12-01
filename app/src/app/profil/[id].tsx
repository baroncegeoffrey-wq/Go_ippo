import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Bars } from '../../components/Charts';
import { BackButton, Badge, Button, Card, Columns, Empty, ErrorText, H2, IconButton, KhakiPanel, Loading, Mono, P, Row, Screen, Serif, Tabs } from '../../components/ui';
import { useLoad } from '../../lib/data';
import type { Outing } from '../../components/Outings';
import { duration, km, pace, parisWall } from '../../lib/format';
import { rpc } from '../../lib/supabase';
import { C, F, FS, R, wide } from '../../lib/theme';

export type Profile = {
  id: string; pseudo: string; avatar_url: string | null; visibility: 'public' | 'secret';
  is_me: boolean; can_see: boolean; follow_status: 'en_attente' | 'accepte' | null;
  secte: { id: string; name: string; color: string; role: string } | null;
  followers_count: number; following_count: number;
  titles: { kind: 'secteur' | 'ville'; label: string; city: string; total_m: number }[];
  dashboard: {
    week_days: number[]; weeks: { week: string; m: number }[]; total_m: number; runs_count: number;
    challenges_count: number; wins_count: number; avg_pace_s: number | null; longest_m: number | null;
  } | null;
  runs: { started_at: string; distance_m: number; duration_s: number; source: string; city: string | null; district: string | null }[] | null;
};

function fmtPace(s: number | null | undefined) {
  if (!s) return '-';
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

type Run = NonNullable<Profile['runs']>[number];
type Period = { day_m: number; week_m: number; month_m: number; total_m?: number; month_days?: number[]; year_months?: number[] } | null;

/**
 * Titres de divinité, sans doublon. La base renvoie « Divinité · 15e arr. » (quartier) et
 * « Divinité de Paris » (ville) ; pour une ville d'un seul quartier (Gentilly), les deux disent la même chose.
 */
function titleLabels(titles: Profile['titles']) {
  const out: string[] = [];
  const villes = new Set(titles.filter((t) => t.kind === 'ville').map((t) => t.city));
  for (const t of titles) {
    if (t.kind === 'ville') { out.push(`Légende de ${t.city}`); continue; }
    const zone = t.label.replace(/^Divinité\s*·\s*/, '').trim();
    if (zone === t.city && villes.has(t.city)) continue; // déjà dit par le titre de la ville
    out.push(zone === t.city ? `Légende de ${zone}` : `Légende du ${zone}`);
  }
  return [...new Set(out)];
}

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

/** "Samedi 28" en heure de Paris */
function dayLabel(iso: string) {
  const d = parisWall(new Date(iso));
  return `${DAYS_FR[d.getUTCDay()]} ${d.getUTCDate()}`;
}

export default function ProfilPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: p, loading, error, reload } = useLoad(() => rpc<Profile>('get_profile', { p_user: id }), [id]);
  const period = useLoad(() => rpc<Period>('user_period_km', { p_user: id }), [id]);
  const [view, setView] = useState<'week' | 'month' | 'year'>('week');
  const [allRuns, setAllRuns] = useState<Run[] | null>(null);
  const { width } = useWindowDimensions();

  if (loading && !p) return <Screen><Loading /></Screen>;
  if (error || !p) return <Screen><BackButton /><ErrorText>{error}</ErrorText></Screen>;

  const d = p.dashboard;
  const today = (new Date().getDay() + 6) % 7;
  const role = p.secte ? `${p.secte.role === 'gourou' ? 'Capitaine' : 'Membre'} de ${p.secte.name}` : 'Coureur sans club';
  const per = period.data;
  const now = parisWall(new Date());
  // Semaine : jour par jour. Mois en cours : jour par jour. Année : janvier à décembre.
  const chart = view === 'week'
    ? { values: (d?.week_days ?? []).map((m) => m / 1000), labels: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], hi: today,
        caption: 'Tes km jour par jour, du lundi au dimanche.', gap: 5 }
    : view === 'month'
      ? { values: (per?.month_days ?? []).map((m) => m / 1000),
          labels: (per?.month_days ?? []).map((_, i) => ([0, 4, 9, 14, 19, 24, 29].includes(i) ? String(i + 1) : '')),
          hi: now.getUTCDate() - 1, caption: `Tes km jour par jour en ${MONTHS_FR[now.getUTCMonth()]}.`, gap: 2 }
      : { values: (per?.year_months ?? []).map((m) => m / 1000), labels: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
          hi: now.getUTCMonth(), caption: `Tes km mois par mois en ${now.getUTCFullYear()}.`, gap: 4 };
  const runs = allRuns ?? (p.runs ?? []).slice(0, 7);
  const moreRuns = !allRuns && (p.runs?.length ?? 0) > 7;
  async function showAllRuns() {
    // Ton profil : tous tes runs (50 derniers). Un autre coureur : les 12 que la base partage.
    setAllRuns(p!.is_me ? await rpc<Run[]>('my_runs') : p!.runs ?? []);
  }
  // le pseudo tient sur une ligne : la taille baisse pour les pseudos longs
  const nameSize = Math.min(34, (Math.min(width, 1080) - 40 - 56 - 70) / (p.pseudo.length * 1.0));

  return (
    <Screen>
      {!p.is_me ? <BackButton /> : null}
      <View style={[s.head, !p.is_me && { paddingTop: 12 }]}>
        <View style={s.me}><Text style={s.meT}>{p.pseudo.charAt(0).toUpperCase()}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* le nom en premier, le club en sous-titre (retour Max 01/12 : même ordre que les autres pages) */}
          <Text style={[s.name, { fontSize: nameSize, lineHeight: nameSize }]}>{p.pseudo.toUpperCase()}</Text>
          {p.secte ? (
            <Pressable accessibilityRole="link" onPress={() => (p.is_me ? router.navigate('/secte') : router.push(`/secte/${p.secte!.id}`))}>
              <Text style={s.club}>{role} <Text style={{ color: C.dim }}>›</Text></Text>
            </Pressable>
          ) : <Serif color={C.accent} style={{ marginTop: 6 }}>{role}</Serif>}
          <Mono style={{ marginTop: 6, fontWeight: '500' }}>{p.followers_count} abonné{p.followers_count > 1 ? 's' : ''}, {p.following_count} suivi{p.following_count > 1 ? 's' : ''}{p.visibility === 'secret' ? ', profil secret' : ''}</Mono>
        </View>
        {p.is_me ? <IconButton icon="settings" label="Réglages" onPress={() => router.navigate('/compte')} /> : null}
      </View>

      {p.titles.length > 0 ? (
        <Row style={{ marginBottom: 14 }}>
          {titleLabels(p.titles).map((t) => <Badge key={t} label={t} color={C.accent} />)}
        </Row>
      ) : null}

      {!p.is_me ? <FollowBar p={p} reload={reload} /> : null}

      {!p.can_see ? (
        <Empty>{`Profil secret. ${p.follow_status === 'en_attente' ? 'Ta demande est en attente.' : 'Suis ce coureur pour voir ses perfs.'}`}</Empty>
      ) : d ? (
        <Columns left={<>
          <View style={s.totals} accessibilityLabel="Km du jour, de la semaine, du mois et au total">
            <View style={s.total}><Text style={s.totalN}>{km(per?.day_m ?? 0)}</Text><Mono style={s.totalL}>km aujourd'hui</Mono></View>
            <View style={[s.total, s.sep]}><Text style={s.totalN}>{km(per?.week_m ?? 0)}</Text><Mono style={s.totalL}>km cette semaine</Mono></View>
            <View style={[s.total, s.rowTop]}><Text style={s.totalN}>{km(per?.month_m ?? 0)}</Text><Mono style={s.totalL}>km ce mois-ci</Mono></View>
            <View style={[s.total, s.sep, s.rowTop]}><Text style={[s.totalN, { color: C.accent }]}>{km(per?.total_m ?? d.total_m)}</Text><Mono style={s.totalL}>km au total</Mono></View>
          </View>

          {/* Palmarès : courses jouées et victoires, en grand */}
          <View style={s.palm}>
            <View style={s.palmCell}><Text style={s.palmN}>{d.challenges_count}</Text><Text style={s.palmL}>course{d.challenges_count > 1 ? 's' : ''} jouée{d.challenges_count > 1 ? 's' : ''}</Text></View>
            <View style={[s.palmCell, { backgroundColor: C.accent }]}><Text style={s.palmN}>{d.wins_count}</Text><Text style={s.palmL}>victoire{d.wins_count > 1 ? 's' : ''}</Text></View>
          </View>

          <View style={{ marginTop: 26 }}>
            <Tabs items={[{ id: 'week' as const, label: 'Semaine' }, { id: 'month' as const, label: 'Mois' }, { id: 'year' as const, label: 'Année' }]} value={view} onChange={setView} />
            <Serif size={17} color={C.dim} style={{ marginTop: 10, marginBottom: 12 }}>{chart.caption}</Serif>
            {/* période sans km : une phrase utile plutôt qu'un graphique vide (retour Geoffrey 01/12) */}
            {chart.values.length && chart.values.every((v) => v === 0) ? (
              <View style={s.emptyWeek}>
                <Text style={s.runDay}>{view === 'week' ? 'Pas encore de run cette semaine.' : view === 'month' ? 'Pas encore de run ce mois-ci.' : 'Pas encore de run cette année.'}</Text>
                <Text style={[s.runMeta, { fontSize: FS.sm }]}>{p.runs?.[0] ? `${p.is_me ? 'Ton' : 'Son'} dernier run : ${dayLabel(p.runs[0].started_at).toLowerCase()}, ${km(p.runs[0].distance_m)} km.` : ''}{p.is_me && view === 'week' ? ' Un run avant dimanche soir et ta série continue.' : ''}</Text>
              </View>
            ) : chart.values.length ? (
              <Bars key={view} values={chart.values} labels={chart.labels} highlight={chart.hi} height={106} gap={chart.gap} />
            ) : <P dim>Graphique bientôt disponible.</P>}
          </View>

          <KhakiPanel style={s.pace}>
            {/* l'allure n'est montrée qu'à soi : ici on ne se compare pas (avis négatifs Strava, 30/11) */}
            {p.is_me
              ? <View style={{ flex: 1 }}><Text style={s.paceN}>{fmtPace(d.avg_pace_s)}</Text><Mono style={s.paceL}>ton allure moy. /km (visible par toi seul)</Mono></View>
              : <View style={{ flex: 1 }}><Text style={s.paceN}>{km((d.week_days ?? []).reduce((a, b) => a + b, 0))}</Text><Mono style={s.paceL}>km cette semaine</Mono></View>}
            <View style={{ flex: 1 }}><Text style={s.paceN}>{d.runs_count}</Text><Mono style={s.paceL}>runs</Mono></View>
            <View style={{ flex: 1 }}><Text style={s.paceN}>{km(d.longest_m ?? 0)}</Text><Mono style={s.paceL}>km plus long</Mono></View>
          </KhakiPanel>
        </>} right={<>
          {p.is_me && p.secte ? <MyOutings top={width >= 980} /> : null}
          {/* grand écran : plus d'espace au-dessus, la colonne s'aligne sur le nom et les stats (retour Max 01/12) */}
          <View style={[s.runsHead, width >= 980 && !(p.is_me && p.secte) && { marginTop: 0 }]}>
            <H2 style={{ marginTop: 0, marginBottom: 0 }}>Derniers runs</H2>
          </View>
          {p.runs?.length === 0 ? <Empty>{p.is_me ? 'Lance-toi : ton premier run apparaîtra ici.' : 'Pas encore de run.'}</Empty> : null}
          {runs.map((r) => (
            <View key={r.started_at} style={s.run}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.runDay} numberOfLines={1}>{dayLabel(r.started_at)}{r.district ? `, ${r.district}` : ''}</Text>
                <Text style={s.runMeta}>{duration(r.duration_s)}{p.is_me ? `, ${pace(r.distance_m, r.duration_s).replace(' /km', ' au km')}` : ''}</Text>
              </View>
              <Text style={s.runKm}>{km(r.distance_m)}<Text style={s.runU}> km</Text></Text>
            </View>
          ))}
          {moreRuns ? <Button label="Voir tous les runs" variant="ghost" small style={{ alignSelf: 'flex-start', marginTop: 14 }} onPress={showAllRuns} /> : null}
        </>} />
      ) : null}
    </Screen>
  );
}

/** Mes prochaines sorties (celles où j'ai dit « Je viens ») : retour Max 01/12, sans devoir fouiller le club */
function MyOutings({ top }: { top: boolean }) {
  const { data } = useLoad(() => rpc<Outing[]>('my_club_outings'));
  const mine = (data ?? []).filter((o) => o.upcoming && o.status === 'prevue' && o.my_answer === 'oui')
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return (
    <View style={{ marginTop: top ? 0 : 26 }}>
      <H2 style={{ marginTop: 0 }}>Mes prochaines sorties</H2>
      {mine.length === 0 ? <P dim>Aucune pour l'instant. Les sorties de ton club sont dans l'onglet Actu.</P> : null}
      {mine.map((o) => (
        <Card key={o.id} onPress={() => router.navigate('/secte?onglet=actu' as never)}>
          <Text style={{ fontFamily: F.body, fontWeight: '800', fontSize: FS.md, color: C.text }}>{o.title}</Text>
          <P dim>{new Date(o.starts_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, {o.meeting_place}</P>
        </Card>
      ))}
    </View>
  );
}

function FollowBar({ p, reload }: { p: Profile; reload: () => void }) {
  if (p.is_me) {
    return (
      <Card>
        <P>C'est ton profil tel que les autres le voient.</P>
        <Button label="Réglages du profil" small variant="ghost" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => router.navigate('/compte')} />
      </Card>
    );
  }
  return (
    <Row style={{ marginVertical: 12 }}>
      {p.follow_status === null ? (
        <Button label={p.visibility === 'public' ? '+ Suivre' : '+ Demander à suivre'} color={C.accent}
          onPress={async () => { await rpc('follow_user', { p_user: p.id }); reload(); }} />
      ) : p.follow_status === 'en_attente' ? (
        <>
          <Mono>DEMANDE ENVOYÉE</Mono>
          <Button label="Annuler" small variant="ghost" onPress={async () => { await rpc('unfollow_user', { p_user: p.id }); reload(); }} />
        </>
      ) : (
        <>
          <Mono style={{ color: C.text }}>● ABONNÉ</Mono>
          <Button label="Ne plus suivre" small variant="ghost" onPress={async () => { await rpc('unfollow_user', { p_user: p.id }); reload(); }} />
        </>
      )}
    </Row>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 24, marginBottom: 18 },
  name: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, lineHeight: 34, letterSpacing: -1.5, color: C.text, marginTop: 2, ...wide(125) },
  totals: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 2, borderTopColor: C.text, borderBottomWidth: 1, borderBottomColor: C.line },
  total: { width: '50%', paddingVertical: 14 },
  rowTop: { borderTopWidth: 1, borderTopColor: C.line },
  palm: { flexDirection: 'row', gap: 10, marginTop: 16 },
  palmCell: { flex: 1, backgroundColor: C.dark, borderRadius: R.card, paddingVertical: 14, paddingHorizontal: 16 },
  palmN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, lineHeight: 42, letterSpacing: -1.5, color: C.white, ...wide(125) },
  palmL: { fontFamily: F.body, fontWeight: '700', fontSize: FS.btn, color: C.white, marginTop: 2 },
  sep: { paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: C.line },
  totalN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, letterSpacing: -1, color: C.text, ...wide(120) },
  totalL: { fontWeight: '500', fontSize: FS.btn, marginTop: 2 },
  pace: { flexDirection: 'row', gap: 10, marginTop: 26 },
  paceN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.cream, ...wide(120) },
  paceL: { color: C.dimOnDark, fontWeight: '500', fontSize: FS.btn, marginTop: 2 },
  runsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 26, marginBottom: 6 },
  link: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.accent },
run: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, borderTopWidth: 1, borderTopColor: C.line, gap: 12, paddingVertical: 8, paddingRight: 8 },
  runDay: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text },
  runMeta: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 2 },
  runKm: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.text },
  runU: { fontFamily: F.body, fontWeight: '600', fontSize: FS.xs, color: C.dim },
  emptyWeek: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, gap: 4 },
  me: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  meT: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, color: C.cream, ...wide(120) },
  club: { fontFamily: F.body, fontWeight: '800', fontSize: FS.md, color: C.accent, marginTop: 6 },
});
