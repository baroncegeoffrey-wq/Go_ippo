// Accueil, DA Piste : tes km de la semaine en énorme, tes courses en couloirs de piste.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Bars } from '../components/Charts';
import { HealthCard } from '../components/HealthSync';
import { StartSteps } from '../components/StartSteps';
import { MyNextOutings, NextOuting } from '../components/Outings';
import { Notifs } from '../components/Notifs';
import { Inbox, Streak } from '../components/Social';
import { Avatar, rowStyles as rs } from '../components/ClubStats';
import { RaceProgress, Scoreboard, type TeamScore } from '../components/Scoreboard';
import { supabase } from '../lib/supabase';
import { Badge, Button, Card, Columns, Empty, ErrorText, H2, Loading, Mono, P, Row, Screen, Serif } from '../components/ui';
import { useAuth } from '../lib/auth';
import { shortDate, useMyCity } from '../lib/city';
import { getMyChallenges, getTeamScores, useLoad, useRunsRealtime, type Team } from '../lib/data';
import { courseName, dateTime, km, MODE_LABEL, parisWall, timeLeft } from '../lib/format';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import type { Profile } from './profil/[id]';

/** Numéro de la semaine (ISO), ex : 48 */
function weekNumber() {
  const d = new Date();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

/** Phrase sous les couloirs : qui mène, de combien */
/** Phrase d'accueil selon la semaine : encourager sans juger l'allure */
function weekLine(m: number, pseudo: string) {
  const k = m / 1000;
  if (k === 0) return `${pseudo ? `${pseudo}, t` : 'T'}a semaine commence ici. Même 1 km compte.`;
  if (k < 5) return 'Bien parti. Chaque petit km compte pour la bande.';
  if (k < 15) return 'Belle semaine. Ton club peut compter sur toi.';
  return 'Grosse semaine. Tu tires la bande vers le haut.';
}

export default function Home() {
  const { profile, session } = useAuth();
  const me = session?.user.id;
  const { width } = useWindowDimensions();
  const here = useMyCity();
  const { data, loading, error, reload } = useLoad(async () => {
    const [mine, my] = await Promise.all([
      getMyChallenges(),
      me ? rpc<Profile>('get_profile', { p_user: me }) : Promise.resolve(null),
    ]);
    const liveIds = mine.filter((m) => m.challenge.status === 'en_cours').map((m) => m.challenge.id);
    const scores = await getTeamScores(liveIds);
    // coéquipiers nommés (test du 30/11 : « on ne sait pas avec qui on court »)
    const mates = liveIds.length ? ((await supabase.from('member_scores').select('challenge_id, team_id, user_id, pseudo, total_m').in('challenge_id', liveIds)).data ?? []) : [];
    return { mine, scores, my, mates: mates as { challenge_id: string; team_id: string; user_id: string; pseudo: string; total_m: number }[] };
  }, [me]);
  useRunsRealtime(reload);

  const live = data?.mine.filter((m) => m.challenge.status === 'en_cours') ?? [];
  const waiting = data?.mine.filter((m) => m.challenge.status === 'inscriptions') ?? [];
  const week = data?.my?.dashboard?.week_days ?? [0, 0, 0, 0, 0, 0, 0];
  const weekM = week.reduce((a, b) => a + b, 0);
  // jour de la semaine à Paris, comme la base (audit Gemini 02/12)
  const today = (parisWall().getUTCDay() + 6) % 7;
  const pseudo = profile?.pseudo ?? '';
  // sur téléphone, les couloirs vont d'un bord à l'autre de l'écran
  const bleed = width < 980 ? { marginHorizontal: -20 } : null;
  // Le chiffre géant doit tenir sur une ligne à côté de "KM" : taille calculée sur la place dispo
  const col = width < 980 ? Math.min(width, 1080) - 40 : (Math.min(width, 1080) - 40 - 28) * 0.58;
  const bigSize = Math.min(118, (col - 100) / (km(weekM).length * 0.78));

  return (
    <Screen>
      <View style={s.header}>
        <Text style={s.logo}>GO IPPO</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', zIndex: 20 }}>
          <Notifs />
          <Pressable accessibilityLabel="Mon profil" onPress={() => me && router.push(`/profil/${me}`)} style={s.avatar}>
            <Text style={s.avatarText}>{pseudo.charAt(0).toUpperCase() || '?'}</Text>
          </Pressable>
        </View>
      </View>

      {here.away ? (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/compte')} style={s.away}>
          <Text style={s.awayText}>En déplacement à {here.away} jusqu'au {shortDate(here.awayUntil!)}. Tu vois ses clubs, sorties et courses ; tes km comptent toujours pour ton club.</Text>
        </Pressable>
      ) : null}
      {!loading && data ? (
        <StartSteps hasRuns={(data.my?.dashboard?.runs_count ?? 0) > 0} hasCourse={data.mine.length > 0} hasSecte={!!data.my?.secte} />
      ) : null}

      <Columns left={<>
        {/* Ta semaine */}
        <Mono style={{ fontSize: FS.sm }}>Semaine {weekNumber()}, {pseudo || 'toi'}</Mono>
        <View style={s.bigRow}>
          <Text style={[s.big, { fontSize: bigSize, lineHeight: bigSize * 0.88, letterSpacing: -bigSize * 0.06 }]}>{km(weekM)}</Text>
          <Text style={s.bigUnit}>KM</Text>
        </View>
        <Serif size={30} color={C.accent} style={{ marginTop: 8 }}>{weekLine(weekM, pseudo)}</Serif>
        <P dim style={{ marginTop: 6 }}>Tes km du lundi au dimanche. Ils comptent pour ton club et pour tes courses.</P>
        <Streak />
        <View style={{ marginTop: 16 }}>
          <Bars values={week.map((m) => m / 1000)} labels={['L', 'M', 'M', 'J', 'V', 'S', 'D']} highlight={today} height={64} track />
        </View>

        {loading ? <Loading /> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}

        {/* Ta course (harmonisé 01/12) : même carte à bandeau orange que la page course, toutes les infos gardées */}
        {live.map(({ challenge: c, team }) => {
          const teams = data!.scores.filter((x) => x.challenge_id === c.id);
          const mine = teams.find((t) => t.team_id === team?.id);
          const mates = data!.mates.filter((m) => m.challenge_id === c.id && m.team_id === team?.id && m.user_id !== me).sort((a, b) => b.total_m - a.total_m);
          return (
            <View key={c.id} style={{ marginTop: 28 }}>
              <H2 style={{ marginTop: 0, marginBottom: 4 }}>{MODE_LABEL[c.mode]}</H2>
              <P dim style={{ marginBottom: 10 }}>{courseName(c)}. Chaque km de chacun s'ajoute à ton équipe, cours quand tu veux.</P>
              {/* @ts-expect-error dataSet existe sur le web */}
              <Pressable dataSet={{ kk: 'card' }} accessibilityRole="button" accessibilityLabel={`Ouvrir ${courseName(c)}`} onPress={() => router.push(`/course/${c.id}`)} style={s.card}>
                <View style={s.band}>
                  <Text style={s.bandDay} numberOfLines={1}>FIN DANS {timeLeft(c.ends_at).toUpperCase()}</Text>
                  {mine ? <Text style={s.bandKm}>{km(mine.total_m)} km</Text> : null}
                </View>
                <View style={{ padding: 16 }}>
                  <RaceProgress startsAt={c.starts_at} endsAt={c.ends_at} teams={teams} myTeamId={team?.id} />
                  <Scoreboard teams={teams} myTeamId={team?.id} />
                  {team ? (
                    <P dim style={{ marginTop: 12 }}>
                      Avec toi : {mates.map((m) => `${m.pseudo} (${km(m.total_m)} km)`).join(', ') || 'personne pour l\'instant'}.
                    </P>
                  ) : null}
                  <Text style={s.more}>Voir la course et le chat ›</Text>
                </View>
              </Pressable>
            </View>
          );
        })}
        {!loading && live.length === 0 ? (
          <View style={{ marginTop: 28 }}>
            <H2 style={{ marginTop: 0, marginBottom: 4 }}>En cours</H2>
            <P dim style={{ marginBottom: 10 }}>Une course, c'est des équipes équilibrées qui cumulent des km pendant 3 à 7 jours. Avec ou sans club.</P>
            <Button label="Trouver une course" color={C.accent} onPress={() => router.navigate('/courses')} />
          </View>
        ) : null}
      </>} right={<>
        <View style={{ height: width < 980 ? 28 : 0 }} />
        <HealthCard onSynced={reload} />
        {data?.my?.secte ? <NextOuting /> : null}
        <Inbox />

        {/* mes sorties acceptées à côté des courses en attente (retour Max 01/12) ; un clic ouvre l'onglet Actu du club */}
        {data?.my?.secte ? <MyNextOutings /> : null}
        {waiting.length > 0 ? <H2 style={{ marginBottom: 4 }}>En attente de départ</H2> : null}
        {waiting.length > 0 ? <P dim style={{ marginBottom: 10 }}>Tu es inscrit : au départ, on fait des équipes équilibrées, forts et débutants mélangés.</P> : null}
        {waiting.map(({ challenge: c, players, places }) => (
          <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push(`/course/${c.id}`)} style={({ pressed }) => [rs.row, pressed && { opacity: 0.6 }]}>
            <Avatar pseudo={courseName(c)} color={C.panel2} ink={C.text} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={rs.name} numberOfLines={1}>{courseName(c)}</Text>
              <Text style={rs.meta} numberOfLines={1}>{players}/{places} inscrits, {c.team_size} v {c.team_size}, départ {dateTime(c.starts_at)}</Text>
            </View>
            <Text style={[rs.kmU, { fontSize: FS.lg }]}>›</Text>
          </Pressable>
        ))}

        <Pressable accessibilityRole="button" onPress={() => router.push('/avis?from=accueil')} style={[s.missing, { marginTop: 28 }]}>
          <View style={[s.dot, { backgroundColor: C.accent }]} />
          <Text style={s.missingText}>Tu testes Go Ippo ?</Text>
          <Text style={s.missingLink}>Donner ton avis</Text>
        </Pressable>
      </>} />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 20, paddingBottom: 22, zIndex: 20 },
  logo: { fontFamily: F.logo, fontWeight: '900', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  avatar: { width: 44, height: 44, borderRadius: R.round, backgroundColor: C.khaki, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.cream, fontFamily: F.body, fontWeight: '800', fontSize: FS.md, ...wide(125) },
  away: { backgroundColor: C.khaki, borderRadius: R.card, padding: 14, marginBottom: 16 },
  awayText: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, lineHeight: 21, color: C.cream },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  big: { fontFamily: F.display, fontWeight: '900', color: C.text, ...wide(125) },
  bigUnit: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, color: C.text, ...wide(125) },
  raceHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  h2: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, flexShrink: 1, ...wide(125) },
  missing: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  dot: { width: 8, height: 8, borderRadius: R.sq, backgroundColor: C.khaki },
  missingText: { flex: 1, fontFamily: F.body, fontSize: FS.sm, color: C.text },
  missingLink: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.accent },
  card: { backgroundColor: C.panel, borderRadius: R.card, overflow: 'hidden' },
  band: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bandDay: { flex: 1, fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, ...wide(115) },
  bandKm: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.cream, ...wide(120) },
  more: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.accent, marginTop: 12 },
  cardTitle: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(120) },
});
