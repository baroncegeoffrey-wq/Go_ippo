import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Chat } from '../../components/Chat';
import { Avatar, rowStyles as rs } from '../../components/ClubStats';
import { RunnerLink } from '../../components/SocialSettings';
import { RaceProgress, Scoreboard, type TeamScore } from '../../components/Scoreboard';
import { ShareCardButton } from '../../components/ShareCard';
import { EffortOfWeek } from '../../components/Social';
import { BackButton, Badge, BigNumber, Button, Card, Chip, Columns, DataPanel, Empty, ErrorText, H2, Loading, Mono, P, Row, Screen, Stripe, Title, TopBar } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { type Challenge, type Team, useLoad, useRunsRealtime } from '../../lib/data';
import { courseName, dateTime, km, MODE_LABEL, STATUS_LABEL, timeLeft } from '../../lib/format';
import { rpc, supabase } from '../../lib/supabase';
import { C, F, FS, R, wide } from '../../lib/theme';
import { universe } from '../../lib/universes';

type Member = { challenge_id: string; team_id: string | null; user_id: string; pseudo: string; avatar_url: string | null; total_m: number; runs_count: number };
type Channel = { id: string; team_id: string | null; type: 'general' | 'team' };

export default function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, isAdmin, profile } = useAuth();
  const me = session?.user.id;
  const [tab, setTab] = useState<'team' | 'general'>('team');

  const { data, loading, error, reload } = useLoad(async () => {
    const [c, teams, scores, members, channels] = await Promise.all([
      supabase.from('challenges').select('*').eq('id', id).single(),
      supabase.from('teams').select('*').eq('challenge_id', id),
      supabase.from('team_scores').select('*').eq('challenge_id', id),
      supabase.from('member_scores').select('*').eq('challenge_id', id),
      supabase.from('channels').select('*').eq('challenge_id', id),
    ]);
    if (c.error) throw new Error('Course introuvable ou non visible');
    return {
      c: c.data as Challenge,
      teams: (teams.data ?? []) as Team[],
      scores: (scores.data ?? []) as TeamScore[],
      members: (members.data ?? []) as Member[],
      channels: (channels.data ?? []) as Channel[],
    };
  }, [id]);
  const onRun = useCallback(() => { reload(); }, [reload]);
  useRunsRealtime(onRun);

  if (loading) return <Screen><Loading /></Screen>;
  if (error || !data) return (
    <Screen>
      <BackButton />
      <Empty>Cette course n'existe plus, ou elle est réservée à ses coureurs.</Empty>
      <Button label="Voir les courses" style={{ alignSelf: 'flex-start' }} onPress={() => router.navigate('/courses')} />
    </Screen>
  );

  const { c, teams, scores, members, channels } = data;
  const meMember = members.find((m) => m.user_id === me);
  const myTeam = teams.find((t) => t.id === meMember?.team_id);
  const myScore = scores.find((s) => s.team_id === myTeam?.id);
  const pseudos = Object.fromEntries(members.map((m) => [m.user_id, m.pseudo]));
  const teamChannel = channels.find((ch) => ch.type === 'team' && ch.team_id === myTeam?.id);
  const generalChannel = channels.find((ch) => ch.type === 'general');
  const ended = c.status === 'termine';
  const winner = ended ? [...scores].sort((a, b) => a.rank - b.rank)[0] : null;

  const runnersList = (
        <>
          {/* mêmes lignes que les classements du club (retour Geoffrey 01/12 : tout harmoniser) */}
          {teams.map((t) => {
            const list = members.filter((m) => m.team_id === t.id).sort((a, b) => b.total_m - a.total_m);
            const sum = list.reduce((x, m) => x + m.total_m, 0);
            return (
              <View key={t.id} style={{ marginBottom: 18 }}>
                <Row style={{ alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: universe(t.color).deep }} />
                  <Text style={rs.name}>{t.name}</Text>
                  {t.id === myTeam?.id ? <Text style={rs.tag}>ton équipe</Text> : null}
                  <Text style={[rs.meta, { marginLeft: 'auto', marginTop: 0 }]}>{km(sum)} km</Text>
                </Row>
                {list.map((m, i) => (
                  <View key={m.user_id} style={[rs.row, m.user_id === me && rs.rowMe]}>
                    <Text style={[rs.rk, i > 0 && { color: C.dim }]}>{i + 1}</Text>
                    <Avatar userId={m.user_id} pseudo={m.pseudo} color={m.user_id === me ? C.accent : universe(t.color).deep} ink={C.cream} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                        <RunnerLink id={m.user_id} pseudo={m.pseudo} style={rs.name} />
                        {m.user_id === me ? <Text style={rs.tag}>toi</Text> : null}
                      </View>
                      <Text style={rs.meta}>{m.runs_count} run{m.runs_count > 1 ? 's' : ''} pendant la course</Text>
                    </View>
                    <Text style={rs.km}>{km(m.total_m)}<Text style={rs.kmU}> km</Text></Text>
                  </View>
                ))}
              </View>
            );
          })}
        </>
  );

  return (
    <Screen>
      <BackButton />
      <View style={{ height: 12 }} />
      <Row>
        <Badge label={MODE_LABEL[c.mode]} color={C.panel2} />
        <Badge label={STATUS_LABEL[c.status]} color={c.status === 'en_cours' ? C.khaki : c.status === 'inscriptions' ? C.khaki : C.panel2} />
      </Row>
      <Title>{courseName(c)}</Title>
      <P dim style={{ marginBottom: 18 }}>
        {c.team_size} contre {c.team_size}{c.nb_teams > 2 ? `, ${c.nb_teams} équipes` : ''}, {c.duration_days} jours. Du {dateTime(c.starts_at)} au {dateTime(new Date(new Date(c.ends_at).getTime() - 60000).toISOString())}.
      </P>


      {ended && winner ? (
        <Card color={winner.team_color} style={{ alignItems: 'center' }}>
          <Mono>Victoire</Mono>
          <Title>{winner.team_name}</Title>
          <P>remporte la course avec {km(winner.total_m)} km</P>
          {myTeam ? <P dim>{myTeam.id === winner.team_id ? 'Victoire ! Bravo à toute l\'équipe.' : 'Défaite. La revanche se prépare dès maintenant.'}</P> : null}
        </Card>
      ) : null}

      <Columns left={<>
      {/* inscriptions (retour Geoffrey 01/12 : la page était bancale) : même carte à bandeau orange que les sorties */}
      {c.status === 'inscriptions' ? (() => {
        const places = c.team_size * c.nb_teams;
        const min = c.team_size * 2;
        const pct = Math.min(100, Math.round((members.length / places) * 100));
        const d = new Date(c.starts_at);
        return (
          <View>
          <H2 style={{ marginTop: 0 }}>Les inscriptions</H2>
          <View style={st.card}>
            <View style={st.band}>
              <Text style={st.bandDay}>DÉPART {d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</Text>
              <Text style={st.bandHour}>{d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
            <View style={{ padding: 16, gap: 6 }}>
              <BigNumber value={`${members.length}/${places}`} unit="coureurs inscrits" size={50} />
              <View style={st.gauge}><View style={[st.gaugeFill, { width: `${pct}%` }]} /></View>
              <P dim>{members.length >= min
                ? 'Assez de monde pour partir. Les équipes sont tirées au départ, équilibrées selon les km de chacun.'
                : `Encore ${min - members.length} coureur${min - members.length > 1 ? 's' : ''} pour lancer la course (${min} minimum), sinon elle est annulée. Les équipes sont tirées au départ, équilibrées selon les km de chacun.`}</P>
              <View style={{ marginTop: 6 }}>
                {members.map((m) => (
                  <View key={m.user_id} style={[rs.row, m.user_id === me && rs.rowMe]}>
                    <Avatar userId={m.user_id} pseudo={m.pseudo} color={m.user_id === me ? C.accent : C.panel2} ink={m.user_id === me ? C.cream : C.text} />
                    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <RunnerLink id={m.user_id} pseudo={m.pseudo} style={rs.name} />
                      {m.user_id === me ? <Text style={rs.tag}>toi</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
              {meMember && c.mode !== 'mission_divine' ? (
                <Button label="Quitter la course" confirm="Quitter ? Appuie encore" variant="ghost" color={C.dim} small style={{ marginTop: 8, alignSelf: 'flex-start' }}
                  onPress={async () => { await rpc('leave_challenge', { p_challenge_id: c.id }); router.navigate('/'); }} />
              ) : null}
              {!meMember && c.mode !== 'mission_divine' ? (
                <Button label="Prendre un dossard" color={C.accent} style={{ marginTop: 8 }} onPress={async () => { await rpc('join_challenge', { p_challenge_id: c.id }); reload(); }} />
              ) : null}
            </View>
          </View>
          </View>
        );
      })() : null}
      {c.status !== 'inscriptions' && scores.length > 0 ? (
        <>
          {/* refonte (retour Geoffrey 01/12) : une carte à bandeau orange comme les sorties, le score de ton équipe dedans */}
          <H2 style={{ marginTop: 0 }}>Classement</H2>
          <View style={st.card}>
            <View style={st.band}>
              <Text style={st.bandDay}>{ended ? 'COURSE TERMINÉE' : `FIN DANS ${timeLeft(c.ends_at).toUpperCase()}`}</Text>
              {myScore ? <Text style={st.bandHour}>{km(myScore.total_m)} km</Text> : null}
            </View>
            <View style={{ padding: 16 }}>
              {myScore ? <P dim style={{ marginBottom: 10 }}>{myTeam?.name}, ton équipe : chaque km de chacun s'ajoute.</P> : null}
              {!ended ? <RaceProgress startsAt={c.starts_at} endsAt={c.ends_at} teams={scores} myTeamId={myTeam?.id} /> : null}
              <Scoreboard teams={scores} myTeamId={myTeam?.id} />
            </View>
          </View>
          <EffortOfWeek challengeId={c.id} />
          <ShareCardButton label={ended ? 'Partager le résultat' : 'Partager le score'} data={{
            courseName: courseName(c), modeLabel: MODE_LABEL[c.mode], ended, timeLeft: timeLeft(c.ends_at),
            teams: scores, myTeamId: myTeam?.id, myKm: meMember?.total_m, pseudo: profile?.pseudo,
          }} />
        </>
      ) : null}
      {/* coureur de la course : les coureurs à gauche, le chat à droite */}
      {meMember && c.status !== 'inscriptions' && teams.length > 0 ? <><H2>Les coureurs</H2>{runnersList}</> : null}

      </>} right={<>
      {(teamChannel || generalChannel) ? (
        <>
          <H2 style={{ marginTop: 0 }}>Chats</H2>
          <Row style={{ marginBottom: 10 }}>
            {teamChannel ? <Chip label={`Équipe ${myTeam?.name ?? ''}`} active={tab === 'team'} onPress={() => setTab('team')} color={myTeam?.color} /> : null}
            {generalChannel ? <Chip label="Général (tout le monde)" active={tab === 'general' || !teamChannel} onPress={() => setTab('general')} /> : null}
          </Row>
          {tab === 'team' && teamChannel ? <Chat key={teamChannel.id} channelId={teamChannel.id} pseudos={pseudos} /> : null}
          {(tab === 'general' || !teamChannel) && generalChannel ? <Chat key={generalChannel.id} channelId={generalChannel.id} pseudos={pseudos} /> : null}
        </>
      ) : !meMember && c.status !== 'inscriptions' ? (
        <>
          {/* spectateur : les coureurs à droite, et une invitation à jouer à la place du chat */}
          <H2 style={{ marginTop: 0 }}>Les coureurs</H2>
          {runnersList}
          {!ended ? (
            <View style={st.soon}>
              <Text style={rs.name}>Envie d'en être ?</Text>
              <P dim style={{ marginTop: 4, marginBottom: 10 }}>Tu regardes cette course en spectateur : son chat est réservé à ses coureurs. Prends un dossard dans une course ouverte, les équipes sont tirées au départ.</P>
              <Button label="Trouver une course" color={C.accent} onPress={() => router.navigate('/courses')} />
            </View>
          ) : null}
        </>
      ) : c.status === 'inscriptions' && meMember ? (
          <View style={{ marginTop: 0 }}>
            <H2 style={{ marginTop: 0 }}>Chats</H2>
            <View style={st.soon}><P dim>Le chat de ton équipe et le chat général s'ouvrent au départ, quand les équipes sont tirées. En attendant, fais tourner la course : plus on est, plus c'est drôle.</P></View>
          </View>
        ) : null}
      </>} />

      {isAdmin ? (
        <>
          <H2>Admin</H2>
          <P dim style={{ marginBottom: 8 }}>Réservé aux tests de la démo. Une course publiée apparaît déjà dans Courses : pas besoin de la lancer.</P>
          <Row>
            {c.status === 'inscriptions' ? (
              <Button label="Forcer le départ maintenant" small color={C.accent}
                confirm={members.length < 6 ? `${members.length} joueur${members.length > 1 ? 's' : ''} sur 6 min : elle sera ANNULÉE` : 'Départ immédiat. Sûr ?'}
                onPress={async () => { await rpc('start_challenge_now', { p_challenge_id: c.id }); reload(); }} />
            ) : null}
            {c.status === 'en_cours' ? <Button label="Terminer maintenant" confirm="Terminer pour tout le monde ?" small color={C.accent} onPress={async () => { await rpc('end_challenge_now', { p_challenge_id: c.id }); reload(); }} /> : null}
          </Row>
        </>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.panel, borderRadius: R.card, overflow: 'hidden', marginBottom: 14 },
  band: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  bandDay: { flex: 1, fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, ...wide(115) },
  bandHour: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.cream, ...wide(120) },
  gauge: { height: 10, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden', marginVertical: 4 },
  gaugeFill: { height: 10, borderRadius: R.pill, backgroundColor: C.accent },
  soon: { backgroundColor: C.panel, borderRadius: R.card, padding: 16 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line },
  memberKm: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.text, ...wide(115) },
});
