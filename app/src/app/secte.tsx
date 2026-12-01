// Ma secte, DA Piste. Retours de Geoffrey (30/11) :
// - listes longues : 5 premiers puis « Afficher les X autres » (demandes, disciples) ;
// - Mission divine et Battle royale : une cartouche qui explique, puis un bouton qui ouvre le formulaire ;
// - Battle royale impossible (bouton grisé) sous 6 membres ;
// - historique des défis et des courses : les 3 derniers, statut en couleur (annulé bien visible) ;
// - couleur, nom, dissolution : rangés dans les réglages de la secte (roue en haut) ;
// - nom d'une secte = lien vers sa page.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chat } from '../components/Chat';
import { CityOutings, Outings } from '../components/Outings';
import { ClubFeed } from '../components/Social';
import { SecteRanking } from '../components/SecteRanking';
import { Avatar, ClubStatsHeader, rowStyles as rowSt } from '../components/ClubStats';
import { ClubSettings } from './secte-reglages';
import { StartPicker, useStart } from '../components/StartPicker';
import {
  Badge, Button, Card, Chip, Columns, Empty, ErrorText, H2, Icon, IconButton, Input, Loading, P, Row, Screen, Serif,
  ScrollList, SearchField, StatusBadge, normName, Stripe, Tabs, TextLink, Title, useShowMore,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { sameCity, useClubCities, useMyCity } from '../lib/city';
import { type Challenge, getTeamScores, useLoad } from '../lib/data';
import { courseName, dateShort, dateTime, km, MODE_LABEL, timeLeft } from '../lib/format';
import { universe } from '../lib/universes';
import { errMsg, rpc, supabase } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { SecteBanner, UniversePicker } from '../components/SecteUniverse';
import { RunnerLink } from '../components/SocialSettings';

export type Member = { user_id: string; pseudo: string; avatar_url: string | null; role: 'gourou' | 'disciple' };
type Duel = { id: string; week_start: string; status: string; team_size: number; direction: 'envoye' | 'recu'; opponent: { id: string; name: string; color: string } };
export type MySecte = {
  secte: { id: string; name: string; description: string | null; color: string; logo_url: string | null };
  my_role: 'gourou' | 'disciple';
  members: Member[];
  join_requests: { id: string; user_id: string; pseudo: string; message: string | null; created_at: string }[] | null;
  duels: Duel[];
  mission_entry: { week_start: string; status: string; players: string[] } | null;
};
type MissionSecte = { id: string; name: string; color: string; members_count: number; city: string | null; km_30d: number; same_city: boolean };
type RankLine = { id: string; name: string; color: string; city: string | null; members_count: number; km_30d: number; wins: number; missions: number; is_mine: boolean; my_city: string | null };
type ClubRow = SecteRow & { st: RankLine | null };
type SecteRow = { id: string; name: string; description: string | null; color: string; members_count: number; gourou_pseudo: string; my_request: string | null };

/** Battle royale : 2 équipes de 3 au minimum */
const BR_MIN = 6;
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const openSecte = (id: string) => router.push(`/secte/${id}`);

export default function SectePage() {
  const { data, loading, error, reload } = useLoad(() => rpc<MySecte | null>('my_secte'));
  if (loading) return <Screen><Loading /></Screen>;
  if (error) return <Screen><ErrorText>{error}</ErrorText></Screen>;
  return data ? <MySectePage s={data} reload={reload} /> : <NoSecte reload={reload} />;
}

/* ---------- Pas encore de secte : chercher, demander, ou créer ---------- */

function NoSecte({ reload }: { reload: () => void }) {
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [color, setColor] = useState('#B9A6FF');
  const [founding, setFounding] = useState(false);
  const city = useMyCity();
  const [clubCity, setClubCity] = useState(city.active ?? '');
  const chosen = useClubCities();
  const [sort, setSort] = useState<'km' | 'wins' | 'members' | 'az'>('km');
  const [scope, setScope] = useState<'ville' | 'partout' | null>(null);
  // recherche par nom (search_sectes) + stats et ville de chaque club (secte_ranking) : une seule liste (retour Max 01/12)
  const list = useLoad(() => rpc<SecteRow[]>('search_sectes', { p_query: '' }));
  const stats = useLoad(() => rpc<RankLine[]>('secte_ranking'));
  // ta ville : celle que tu représentes (ou où tu es en déplacement), sinon celle devinée depuis tes runs
  const myCity = city.active ?? stats.data?.[0]?.my_city ?? null;
  const cityOf = (id: string, guessed: string | null | undefined) => chosen.data?.get(id) ?? guessed ?? null;
  const where = scope ?? (myCity ? 'ville' : 'partout');
  const byId = new Map((stats.data ?? []).map((l) => [l.id, { ...l, city: cityOf(l.id, l.city) }]));
  const rows: ClubRow[] = [
    ...(list.data ?? []).map((r) => ({ ...r, st: byId.get(r.id) ?? null })),
    // clubs absents des 30 premiers noms renvoyés par search_sectes : on les reprend depuis le classement
    ...(stats.data ?? []).filter((l) => !(list.data ?? []).some((r) => r.id === l.id))
      .map((l) => ({ id: l.id, name: l.name, description: null, color: l.color, members_count: l.members_count, gourou_pseudo: '', my_request: null, st: byId.get(l.id) ?? l })),
  ];
  const needle = norm(q);
  const filtered = rows
    .filter((r) => !needle || norm(r.name).includes(needle) || norm(r.st?.city ?? '').includes(needle))
    .filter((r) => needle || where === 'partout' || !myCity || sameCity(r.st?.city, myCity));
  const sorted = [...filtered].sort((a, b) =>
    sort === 'az' ? a.name.localeCompare(b.name, 'fr')
    : sort === 'members' ? b.members_count - a.members_count
    : sort === 'wins' ? (b.st?.wins ?? 0) - (a.st?.wins ?? 0) || (b.st?.km_30d ?? 0) - (a.st?.km_30d ?? 0)
    : (b.st?.km_30d ?? 0) - (a.st?.km_30d ?? 0));
  const firstOfCity = (r: ClubRow) => !!r.st?.city && r.st.km_30d > 0 && !rows.some((o) => sameCity(o.st?.city, r.st!.city) && (o.st?.km_30d ?? 0) > r.st!.km_30d);
  const pendingAt = rows.find((r) => r.my_request === 'en_attente');
  const { visible, more } = useShowMore(sorted, 6);

  return (
    <Screen>
      <View style={{ height: 24 }} />
      <Title>Club</Title>
      <Serif color={C.accent} style={{ marginTop: 8, marginBottom: 12 }}>Trouve ton club, ou crée le tien.</Serif>
      <P dim>Un run club, c'est une bande qui cumule des km ensemble, discute dans son chat et se retrouve parfois pour courir pour de vrai. Tu demandes à entrer, le capitaine t'accepte.</P>
      <P dim style={{ marginTop: 8 }}>Personne près de chez toi ? Crée ton club juste en dessous. Tu préfères courir seul pour l'instant ?{' '}
        <Text style={{ color: C.accent, fontWeight: '700' }} accessibilityRole="link" onPress={() => router.navigate('/courses')}>Prends une course ouverte</Text>, sans club.</P>

      <H2>Rejoindre un club</H2>
      {city.away ? <P dim style={{ marginBottom: 10 }}>Tu es en déplacement à {city.away} : on te montre ses clubs. Tu peux en rejoindre un, ou juste venir à leurs sorties ouvertes.</P> : null}
      {city.away ? <CityOutings city={city.away} /> : null}
      {pendingAt ? (
        <View style={st.pending}>
          <P>Ta demande pour <Text style={{ fontWeight: '800' }}>{pendingAt.name}</Text> est en attente. Une seule demande à la fois : annule-la pour en faire une ailleurs.</P>
          <Row>
            <Button label="Voir le club" small variant="ghost" onPress={() => openSecte(pendingAt.id)} />
            <Button label="Annuler ma demande" small variant="ghost" color={C.danger} onPress={async () => { await rpc('cancel_join_request', { p_secte_id: pendingAt.id }); list.reload(); }} />
          </Row>
        </View>
      ) : null}
      {/* recherche + filtres au même endroit (retour Max 01/12) */}
      <SearchField value={q} onChangeText={setQ} placeholder="Nom du club ou ville…" />
      <Row style={{ marginBottom: 6 }}>
        {myCity ? <Chip label={myCity} active={!needle && where === 'ville'} onPress={() => { setQ(''); setScope('ville'); }} /> : null}
        <Chip label="Partout" active={!needle && where === 'partout'} onPress={() => { setQ(''); setScope('partout'); }} />
      </Row>
      <Tabs items={[
        { id: 'km' as const, label: 'Km 30 jours' }, { id: 'wins' as const, label: 'Victoires' },
        { id: 'members' as const, label: 'Membres' }, { id: 'az' as const, label: 'A à Z' },
      ]} value={sort} onChange={setSort} />
      {list.loading ? <Loading /> : null}
      {!list.loading && sorted.length === 0 ? <Empty>{needle ? 'Aucun club à ce nom ou dans cette ville. Crée le premier !' : 'Pas encore de club dans ta ville. Regarde « Partout », ou crée le premier !'}</Empty> : null}
      {visible.map((s) => (
        // carte compacte : on la touche pour voir le club, « Demander à entrer » est sur sa page (audit 30/11)
        <Card key={s.id} onPress={() => openSecte(s.id)}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.secteName} numberOfLines={2}>{s.name}</Text>
              <P dim style={{ marginTop: 2 }}>
                {s.st?.city ? `${s.st.city}, ` : ''}{s.members_count} membre{s.members_count > 1 ? 's' : ''}{s.gourou_pseudo ? `, capitaine ${s.gourou_pseudo}` : ''}
              </P>
              {s.description ? <Serif size={17} style={{ marginTop: 4 }}>{s.description}</Serif> : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              {s.my_request === 'en_attente' ? <Badge label="Demande envoyée" color={C.accent} /> : null}
              {firstOfCity(s) ? <Badge label={`N°1 de ${s.st!.city}`} color={C.khaki} /> : null}
            </View>
          </Row>
          {s.st ? (
            <View style={st.clubStats}>
              <Text style={st.clubStat}><Text style={st.clubStatN}>{s.st.km_30d}</Text> km en 30 j</Text>
              <Text style={st.clubStat}><Text style={st.clubStatN}>{s.st.wins}</Text> victoire{s.st.wins > 1 ? 's' : ''}</Text>
              <Text style={st.clubStat}><Text style={st.clubStatN}>{Math.max(0, s.st.missions - s.st.wins)}</Text> défaite{s.st.missions - s.st.wins > 1 ? 's' : ''}</Text>
            </View>
          ) : null}
          {s.my_request === 'refusee' ? <P dim style={{ marginTop: 6 }}>Ta dernière demande a été refusée.</P> : null}
        </Card>
      ))}
      {more}

      <H2>Créer mon club</H2>
      <P dim style={{ marginBottom: 10 }}>Tu deviens le capitaine : tu acceptes les nouveaux, tu proposes des sorties pour courir ensemble en vrai et tu défies les autres clubs.</P>
      {!founding ? <Button label="+ Créer mon club" color={C.accent} style={{ alignSelf: 'flex-start' }} onPress={() => setFounding(true)} /> : (
        <Card>
          <Input label="Nom" value={name} onChangeText={setName} placeholder="Ex : Les Illuminés du bitume" />
          <Input label="Devise" value={desc} onChangeText={setDesc} placeholder="Votre credo" />
          {city.supported ? <Input label="La ville que représente le club" value={clubCity} onChangeText={setClubCity} placeholder="Ex : Gentilly" autoCapitalize="words" /> : null}
          <Text style={st.label}>Couleur du club</Text>
          <UniversePicker value={color} onChange={setColor} />
          <Text style={[st.label, { marginTop: 14 }]}>Aperçu</Text>
          <SecteBanner name={name || 'Ton club'} color={color} description={desc || null} right="1 membre" />
          <Row style={{ marginTop: 12 }}>
            <Button label="Fonder le club" disabled={name.trim().length < 2} onPress={async () => {
              const id = await rpc<string>('create_secte', { p_name: name.trim(), p_description: desc.trim() || null, p_color: color });
              // la ville du club (colonne sectes.city) : ignorée sans bruit tant que le SQL n'est pas appliqué
              if (clubCity.trim().length >= 2) await supabase.from('sectes').update({ city: clubCity.trim() }).eq('id', id);
              reload();
            }} />
            <Button label="Annuler" variant="ghost" color={C.dim} onPress={() => setFounding(false)} />
          </Row>
        </Card>
      )}

    </Screen>
  );
}

/** Une phrase en haut de chaque onglet du club : à quoi il sert (retour Max 01/12, même format partout) */
function TabIntro({ children }: { children: string }) {
  return <Serif color={C.dim} size={17} style={{ marginTop: 16, marginBottom: 12 }}>{children}</Serif>;
}

/* ---------- Chat de la secte ---------- */

/** Chat entre membres de la secte, sans course (canal créé au premier passage) */
function SecteChat({ members }: { members: Member[] }) {
  const ch = useLoad(() => rpc<string | null>('secte_channel'));
  const pseudos = Object.fromEntries(members.map((m) => [m.user_id, m.pseudo]));
  return (
    <View style={{ marginTop: 16 }}>
      <Serif color={C.dim} size={17} style={{ marginBottom: 10 }}>Entre membres du club, course ou pas. Personne d'autre ne le lit.</Serif>
      {ch.loading ? <Loading /> : null}
      {ch.error ? <ErrorText>{ch.error}</ErrorText> : null}
      {ch.data ? <Chat channelId={ch.data} pseudos={pseudos} /> : null}
    </View>
  );
}

/* ---------- Ma secte ---------- */

function MySectePage({ s, reload }: { s: MySecte; reload: () => void }) {
  const { session } = useAuth();
  const me = session?.user.id;
  const gourou = s.my_role === 'gourou';
  const [missionOpen, setMissionOpen] = useState(false);
  const clubCities = useClubCities();
  const here = useMyCity();
  const [brOpen, setBrOpen] = useState(false);
  const { onglet } = useLocalSearchParams<{ onglet?: string }>();
  type Tab = 'actu' | 'membres' | 'chat' | 'courses' | 'classement' | 'reglages';
  const start: Tab = onglet === 'chat' || onglet === 'membres' || onglet === 'courses' || onglet === 'classement' || onglet === 'reglages' ? onglet : 'actu';
  const [tab, setTab] = useState<Tab>(start);

  const courses = useLoad(async () => {
    const { data } = await supabase.from('challenges').select('*').eq('secte_id', s.secte.id)
      .order('starts_at', { ascending: false }).limit(3);
    return (data ?? []) as Challenge[];
  }, [s.secte.id]);

  const pending = gourou ? (s.join_requests ?? []) : [];
  // gourous à part (3 max) ; les disciples de A à Z, toi d'abord
  const gourous = s.members.filter((m) => m.role === 'gourou').sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
  const disciples = s.members.filter((m) => m.role !== 'gourou')
    .sort((a, b) => (a.user_id === me ? -1 : b.user_id === me ? 1 : a.pseudo.localeCompare(b.pseudo, 'fr')));
  const [err, setErr] = useState<string | null>(null);
  const [dq, setDq] = useState('');
  // une seule liste : capitaines d'abord, puis toi, puis de A à Z
  const shownMembers = [...gourous, ...disciples].filter((m) => !dq.trim() || normName(m.pseudo).includes(normName(dq)));
  const act = async (fn: string, args: Record<string, unknown>) => {
    setErr(null);
    try { await rpc(fn, args); } catch (e) { setErr(errMsg(e)); }
    reload();
  };

  // défis reçus en attente de ta réponse : toujours affichés ; le reste (historique) : les 3 derniers
  const toAnswer = s.duels.filter((d) => d.direction === 'recu' && d.status === 'propose');
  // le défi en cours a sa carte en haut : pas de doublon dans l'historique
  const history = s.duels.filter((d) => !toAnswer.includes(d) && d.status !== 'accepte' && d.status !== 'lance').sort((a, b) => b.week_start.localeCompare(a.week_start)).slice(0, 3);
  const missionBusy = s.duels.some((d) => d.status === 'accepte') || s.mission_entry?.status === 'en_attente';

  return (
    <Screen>
      <View style={{ height: 20 }} />
      <SecteBanner compact name={s.secte.name} color={s.secte.color} description={s.secte.description}
        right={`${clubCities.data?.get(s.secte.id) ? `${clubCities.data.get(s.secte.id)}, ` : ''}${s.members.length} membre${s.members.length > 1 ? 's' : ''}, ${gourou ? 'tu es capitaine' : 'tu es membre'}`} />
      {/* plus de roue dans la cartouche (retour Max 01/12 : un membre croyait gérer le club) : les réglages sont un onglet */}

      {/* Onglets (retour de Geoffrey 30/11) : plus de long défilement, chaque partie de la secte a son onglet */}
      <View style={{ marginTop: 18, marginBottom: 6 }}>
        {/* ordre (retour Max 01/12) : Actu (objectif + sorties), Membres, Chat, Défis, Classement, Réglages */}
        <Tabs<Tab> items={[
          { id: 'actu', label: 'Actu' },
          { id: 'membres', label: pending.length ? `Membres ${pending.length}` : 'Membres' },
          { id: 'chat', label: 'Chat' },
          { id: 'courses', label: toAnswer.length ? `Défis ${toAnswer.length}` : 'Défis' },
          { id: 'classement', label: 'Classement' },
          { id: 'reglages', label: 'Réglages' },
        ]} value={tab} onChange={setTab} />
      </View>
      {tab === 'membres' ? (<>
        <TabIntro>Le club en chiffres, les derniers runs de chacun et tous les membres. Le classement est dans l'onglet Classement.</TabIntro>
        {/* retour Geoffrey 01/12 : chiffres comme le profil en haut, puis fil à gauche et membres à droite, listes de 5 qui défilent */}
        {gourou && pending.length > 0 ? (
          <>
            <H2>Veulent entrer <Text style={{ color: C.accent }}>{pending.length || ''}</Text></H2>
            <ScrollList items={pending} keyOf={(r) => r.id} rows={3} rowH={140} render={(r) => (
              <View style={st.req}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap' }}>
                  <RunnerLink id={r.user_id} pseudo={r.pseudo.toUpperCase()} style={st.reqName} />
                  <TextLink label="Voir ses perfs" onPress={() => router.push(`/profil/${r.user_id}`)} />
                </Row>
                {r.message ? <Serif>« {r.message} »</Serif> : null}
                <View style={st.two}>
                  <Button label="Refuser" confirm="Refuser ?" variant="ghost" style={{ flex: 1 }} onPress={async () => { await rpc('answer_join_request', { p_request_id: r.id, p_accept: false }); reload(); }} />
                  <Button label="Faire entrer" color={C.accent} style={{ flex: 1 }} onPress={async () => { await rpc('answer_join_request', { p_request_id: r.id, p_accept: true }); reload(); }} />
                </View>
              </View>
            )} />
          </>
        ) : null}
        <ClubStatsHeader secteId={s.secte.id} members={s.members.length} city={clubCities.data?.get(s.secte.id) ?? null} />
        <Columns ratio={1} left={<ClubFeed me={me} />} right={<>
          <Text style={[st.h, { marginTop: 0 }]}>Les {s.members.length} membres</Text>
          <Text style={st.sub}>{gourous.length > 1 ? `${gourous.length} capitaines gèrent le club` : 'Le capitaine gère le club'}{gourou && gourous.length < 3 ? ' (jusqu\'à 3 : nomme-les ici)' : ''}.</Text>
          <ScrollList key={dq} items={shownMembers} keyOf={(m) => m.user_id} rows={5} rowH={60} render={(m) => (
            <View style={rowSt.row}>
              <Avatar userId={m.user_id} pseudo={m.pseudo} color={m.user_id === me ? C.accent : m.role === 'gourou' ? C.dark : C.panel} ink={m.user_id === me || m.role === 'gourou' ? C.cream : C.text} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                  <RunnerLink id={m.user_id} pseudo={m.pseudo} style={rowSt.name} />
                  {m.user_id === me ? <Text style={rowSt.tag}>toi</Text> : null}
                  {m.role === 'gourou' ? <Text style={rowSt.cap}>CAPITAINE</Text> : null}
                </View>
                {/* actions du capitaine en petits liens sous le nom : la ligne reste propre, même sur téléphone */}
                {gourou && (m.role !== 'gourou' || gourous.length > 1) ? (
                  <MemberActions captain={m.role === 'gourou'} self={m.user_id === me} canPromote={gourous.length < 3}
                    onRole={(up) => act('set_gourou', { p_user_id: m.user_id, p_gourou: up })}
                    onRemove={() => act('remove_secte_member', { p_user_id: m.user_id })} />
                ) : null}
              </View>
            </View>
          )} />
          {dq && shownMembers.length === 0 ? <P dim>Aucun membre avec ce nom.</P> : null}
          {s.members.length > 5 ? <View style={{ marginTop: 10 }}><SearchField value={dq} onChangeText={setDq} placeholder="Chercher un membre…" /></View> : null}
          {err ? <ErrorText>{err}</ErrorText> : null}
        </>} />
      </>) : null}
      {tab === 'courses' ? (<>
        <TabIntro>Les défis entre clubs : ton club contre un autre sur une semaine, le plus de km cumulés gagne.</TabIntro>

        {/* refonte 01/12 : défi en cours en carte à bandeau, lancer un défi clairement, historique en lignes communes */}
        <LiveDefi secteId={s.secte.id} />
        {toAnswer.map((d) => <DuelCard key={d.id} d={d} gourou={gourou} members={s.members} reload={reload} />)}
        {s.mission_entry ? (
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={st.cardTitle}>Adversaire au hasard</Text>
              <StatusBadge status={s.mission_entry.status === 'en_attente' ? 'propose' : s.mission_entry.status === 'appariee' ? 'accepte' : 'annule'} />
            </Row>
            <P dim>Lundi {dateShort(s.mission_entry.week_start)} : {s.mission_entry.status === 'en_attente' ? 'on vous cherche un club à défier.' : s.mission_entry.status === 'appariee' ? 'adversaire trouvé.' : "pas d'adversaire cette semaine, le défi est annulé. Ce sera pour la prochaine !"}</P>
            {gourou && s.mission_entry.status === 'en_attente' ? <Button label="Se retirer" small variant="ghost" color={C.dim} style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={async () => { await rpc('unregister_mission'); reload(); }} /> : null}
          </Card>
        ) : null}
        <Text style={st.h}>Lancer un défi</Text>
        <Text style={st.sub}>Ton club contre un autre pendant 7 jours : le plus de km cumulés gagne. Il démarre lundi à minuit ; sans adversaire, il est annulé.</Text>
        {gourou ? (
          missionBusy ? <P dim style={{ marginBottom: 10 }}>Ton défi de lundi est déjà calé.</P>
            : missionOpen ? <MissionForm s={s} onClose={() => setMissionOpen(false)} reload={reload} />
              : <Button label="Choisir un adversaire" color={C.accent} style={{ alignSelf: 'flex-start', marginBottom: 10 }} onPress={() => setMissionOpen(true)} />
        ) : <P dim style={{ marginBottom: 10 }}>C'est le capitaine qui lance les défis. Pousse-le dans le chat !</P>}
        {history.length > 0 ? (
          <>
            <Text style={[st.h, { marginTop: 18 }]}>Derniers défis</Text>
            {history.map((d) => d.status === 'propose' ? <DuelCard key={d.id} d={d} gourou={gourou} members={s.members} reload={reload} /> : (
              <Pressable key={d.id} accessibilityRole="link" onPress={() => openSecte(d.opponent.id)} style={({ pressed }) => [rowSt.row, pressed && { opacity: 0.6 }]}>
                <Avatar pseudo={d.opponent.name} color={universe(d.opponent.color).deep} ink={C.cream} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={rowSt.name} numberOfLines={1}>{d.direction === 'recu' ? 'Défiés par ' : 'Contre '}{d.opponent.name}</Text>
                  <Text style={rowSt.meta}>Semaine du {dateShort(d.week_start)}, {d.team_size} contre {d.team_size}</Text>
                </View>
                <StatusBadge status={d.status} />
              </Pressable>
            ))}
          </>
        ) : null}

      </>) : null}
      {tab === 'actu' ? <Outings captain={gourou} /> : null}
      {tab === 'actu' && here.away ? <CityOutings city={here.away} /> : null}
      {tab === 'chat' ? <SecteChat members={s.members} /> : null}
      {tab === 'classement' ? (
        <View style={{ marginTop: 16 }}>
          <SecteRanking me={me} />
        </View>
      ) : null}
      {tab === 'reglages' ? (
        <View style={{ marginTop: 16 }}>
          <TabIntro>{gourou ? 'Nom, devise et couleur du club. Les demandes d\'entrée sont dans l\'onglet Membres.' : 'Quitter le club, c\'est ici. Le nom et la couleur, c\'est le capitaine qui les gère.'}</TabIntro>
          <ClubSettings s={s} reload={reload} />
        </View>
      ) : null}
    </Screen>
  );
}

/** Défi entre clubs en cours : même carte à bandeau orange que les courses */
function LiveDefi({ secteId }: { secteId: string }) {
  const { data } = useLoad(async () => {
    const { data: list } = await supabase.from('challenges').select('*').eq('status', 'en_cours').eq('mode', 'mission_divine');
    const cs = (list ?? []) as Challenge[];
    const scores = await getTeamScores(cs.map((c) => c.id));
    return cs.map((c) => ({ c, teams: scores.filter((t) => t.challenge_id === c.id).sort((a, b) => b.total_m - a.total_m) }))
      .filter((x) => x.teams.some((t) => t.secte_id === secteId));
  }, [secteId]);
  if (!data?.length) return null;
  return (
    <>
      <Text style={st.h}>Défi en cours</Text>
      {data.map(({ c, teams }) => {
        const us = teams.find((t) => t.secte_id === secteId)!;
        const them = teams.find((t) => t.secte_id !== secteId);
        const gap = them ? us.total_m - them.total_m : 0;
        return (
          <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push(`/course/${c.id}`)} style={st.defi}>
            <View style={st.defiBand}>
              <Text style={[st.defiDay, { flex: 1 }]} numberOfLines={1}>CONTRE {(them?.team_name ?? '…').toUpperCase()}</Text>
              <Text style={[st.defiDay, { flexShrink: 0 }]} numberOfLines={1}>FIN DANS {timeLeft(c.ends_at).toUpperCase()}</Text>
            </View>
            <View style={{ padding: 16, gap: 4 }}>
              {[us, them].filter(Boolean).map((t) => (
                <View key={t!.team_id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[rowSt.name, t !== us && { color: C.dim, fontWeight: '600' }]}>{t!.team_name}</Text>
                  <Text style={rowSt.km}>{km(t!.total_m)}<Text style={rowSt.kmU}> km</Text></Text>
                </View>
              ))}
              <Text style={[st.sub, { marginTop: 6, marginBottom: 0 }]}>{gap > 0 ? `Vous menez de ${km(gap)} km. Tenez bon.` : gap < 0 ? `${km(-gap)} km à reprendre. Chaque run compte.` : 'Égalité parfaite. À vous de jouer.'}</Text>
              <Text style={st.more}>Voir le défi et le chat ›</Text>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}

/** Liens du capitaine sous le nom d'un membre ; « Retirer » demande une confirmation */
function MemberActions({ captain, self, canPromote, onRole, onRemove }: { captain: boolean; self: boolean; canPromote: boolean; onRole: (up: boolean) => void; onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  const link = (label: string, onPress: () => void, color: string = C.dim) => (
    <Text accessibilityRole="button" onPress={onPress} style={[st.act, { color }]}>{label}</Text>
  );
  if (captain) return <View style={st.acts}>{link(self ? 'Redevenir membre' : 'Rendre membre', () => onRole(false))}</View>;
  return (
    <View style={st.acts}>
      {canPromote && !sure ? link('Nommer capitaine', () => onRole(true)) : null}
      {sure ? <>{link('Oui, retirer', onRemove, C.danger)}{link('Annuler', () => setSure(false))}</> : link('Retirer', () => setSure(true), C.danger)}
    </View>
  );
}

/** Champ de recherche avec liste déroulante : la liste apparaît dès qu'on touche le champ, et se filtre en tapant */
type Option = { id: string; label: string; sub?: string; tag?: string };
function PickList({ options, placeholder, onPick, emptyText }: { options: Option[]; placeholder: string; onPick: (id: string) => void; emptyText: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const shown = options.filter((o) => !q.trim() || norm(o.label).includes(norm(q)));
  return (
    <View style={{ marginBottom: 12 }}>
      <SearchField value={q} onChangeText={(t) => { setQ(t); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder}
        onClear={open ? () => { setOpen(false); setQ(''); } : undefined} />
      {open ? (
        <ScrollView style={st.drop} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {shown.length === 0 ? <Text style={st.dropEmpty}>{emptyText}</Text> : null}
          {shown.map((o) => (
            <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={o.label} onPress={() => { onPick(o.id); setQ(''); }} style={st.dropRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.dropLabel} numberOfLines={1}>{o.label}</Text>
                {o.sub ? <Text style={st.dropSub} numberOfLines={1}>{o.sub}</Text> : null}
              </View>
              {o.tag ? <Badge label={o.tag} color={C.accent} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** Choix des coureurs : rien d'affiché au départ, la liste (A à Z) s'ouvre en touchant la recherche ; les choisis en puces */
function RunnerPicker({ members, selected, onToggle, max = 5 }: { members: Member[]; selected: string[]; onToggle: (id: string) => void; max?: number }) {
  const chosen = members.filter((m) => selected.includes(m.user_id));
  const options = members.filter((m) => !selected.includes(m.user_id))
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'))
    .map((m) => ({ id: m.user_id, label: m.pseudo, sub: m.role === 'gourou' ? 'capitaine' : undefined }));
  return (
    <>
      {chosen.length > 0 ? (
        <Row style={{ marginBottom: 10 }}>
          {chosen.map((m) => <Chip key={m.user_id} label={`${m.pseudo} ×`} active onPress={() => onToggle(m.user_id)} />)}
        </Row>
      ) : null}
      {selected.length < max ? (
        <PickList options={options} placeholder="Chercher un coureur du club…" emptyText="Aucun coureur avec ce nom." onPick={onToggle} />
      ) : <P dim style={{ marginBottom: 12 }}>{max} coureurs choisis, c'est le maximum.</P>}
    </>
  );
}

/** Cartouche d'explication (mission, battle royale) : titre sur 2 lignes, « + » en haut à droite qui ouvre le formulaire */
function Cartouche({ bg, title, text, add }: {
  bg: string; title: string; text: string;
  add?: { label: string; open: boolean; disabled?: boolean; onPress: () => void };
}) {
  return (
    <View style={[st.explain, { backgroundColor: bg }]}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <Text style={st.explainTitle}>{title}</Text>
        {add ? <IconButton light icon={add.open ? 'close' : 'plus'} label={add.label} disabled={add.disabled} onPress={add.onPress} /> : null}
      </Row>
      <Serif color={C.cream} size={22}>{text}</Serif>
    </View>
  );
}

function useSelection() {
  const [sel, setSel] = useState<string[]>([]);
  return { sel, toggle: (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id])), clear: () => setSel([]) };
}

function DuelCard({ d, gourou, members, reload }: { d: Duel; gourou: boolean; members: Member[]; reload: () => void }) {
  const { sel, toggle } = useSelection();
  const isReceived = d.direction === 'recu';
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Text style={[st.cardTitle, st.secteLink, { flex: 1 }]} accessibilityRole="link" onPress={() => openSecte(d.opponent.id)}>{d.opponent.name}</Text>
        <Row style={{ gap: 6 }}>
          {/* « Envoyé » ne voulait rien dire (retour Max 01/12) : on dit qui a proposé */}
          <Badge label={isReceived ? 'Ils vous défient' : 'Vous les défiez'} color={isReceived ? C.cream : C.panel2} textColor={isReceived ? C.ink : C.text} />
          <StatusBadge status={d.status} />
        </Row>
      </Row>
      <P dim>Lundi {dateShort(d.week_start)}, {d.team_size} contre {d.team_size}</P>
      {isReceived && gourou && d.status === 'propose' ? (
        <View style={{ marginTop: 10 }}>
          <P dim style={{ marginBottom: 6 }}>Choisis tes {d.team_size} coureurs ({sel.length}/{d.team_size})</P>
          <RunnerPicker members={members} selected={sel} onToggle={toggle} max={d.team_size} />
          <Row>
            <Button label="Accepter le défi" small color={C.khaki} disabled={sel.length !== d.team_size}
              onPress={async () => { await rpc('answer_duel', { p_duel_id: d.id, p_accept: true, p_player_ids: sel }); reload(); }} />
            <Button label="Décliner" small variant="ghost" color={C.danger} confirm="Décliner ?" onPress={async () => { await rpc('answer_duel', { p_duel_id: d.id, p_accept: false }); reload(); }} />
          </Row>
        </View>
      ) : null}
      {!isReceived && gourou && d.status === 'propose' ? (
        <Button label="Annuler le défi" small variant="ghost" color={C.dim} confirm="Annuler le défi ?" style={{ marginTop: 8, alignSelf: 'flex-start' }}
          onPress={async () => { await rpc('cancel_duel', { p_duel_id: d.id }); reload(); }} />
      ) : null}
    </Card>
  );
}

function MissionForm({ s, onClose, reload }: { s: MySecte; onClose: () => void; reload: () => void }) {
  const { sel, toggle, clear } = useSelection();
  const [target, setTarget] = useState<string | null>(null);
  // les sectes de ta ville d'abord, puis les plus actives (fonction sectes_for_mission)
  const others = useLoad(() => rpc<MissionSecte[]>('sectes_for_mission'), []);
  const targetRow = others.data?.find((o) => o.id === target);
  const secteOptions = (others.data ?? []).map((o) => ({
    id: o.id, label: o.name,
    sub: `${o.city ?? 'ville inconnue'}, ${o.members_count} membres, ${o.km_30d} km en 30 jours`,
    tag: o.same_city ? 'Ta ville' : undefined,
  }));

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={st.cardTitle}>Préparer le défi entre clubs</Text>
        <IconButton icon="close" label="Fermer" onPress={onClose} />
      </Row>
      <Text style={st.label}>1. Tes coureurs : 3 à 5 ({sel.length}/5)</Text>
      <RunnerPicker members={s.members} selected={sel} onToggle={toggle} />
      <Text style={st.label}>2. Le club à défier</Text>
      {targetRow ? (
        <Row style={{ marginBottom: 12 }}><Chip label={`${targetRow.name} ×`} active onPress={() => setTarget(null)} /></Row>
      ) : (
        <PickList options={secteOptions} placeholder="Chercher un club…" emptyText="Aucun club avec ce nom." onPick={setTarget} />
      )}
      <Row>
        <Button label="Envoyer le défi" color={C.accent} disabled={!target || sel.length < 3}
          onPress={async () => { await rpc('challenge_secte', { p_defender_secte_id: target, p_player_ids: sel }); clear(); setTarget(null); onClose(); reload(); }} />
        <Button label="Adversaire au hasard" variant="ghost" disabled={sel.length < 3}
          onPress={async () => { await rpc('register_mission', { p_player_ids: sel }); clear(); onClose(); reload(); }} />
      </Row>
      {sel.length < 3 ? <P dim style={{ marginTop: 8 }}>Choisis au moins 3 coureurs pour envoyer le défi.</P> : null}
    </Card>
  );
}

function BattleRoyaleForm({ onClose, reload }: { onClose: () => void; reload: () => void }) {
  const [name, setName] = useState('');
  const [size, setSize] = useState(3);
  const [nb, setNb] = useState(2);
  const [days, setDays] = useState(7);
  const { start, setStart, iso } = useStart();
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={st.cardTitle}>Course interne</Text>
        <IconButton icon="close" label="Fermer" onPress={onClose} />
      </Row>
      <Input label="Nom" value={name} onChangeText={setName} placeholder="Ex : Le grand jugement" />
      <Text style={st.label}>Équipes de</Text>
      <Row style={{ marginBottom: 12 }}>{[3, 4, 5].map((n) => <Chip key={n} label={`${n} coureurs`} active={size === n} onPress={() => setSize(n)} />)}</Row>
      <Text style={st.label}>Nombre d'équipes</Text>
      <Row style={{ marginBottom: 12 }}>{[2, 3, 4].map((n) => <Chip key={n} label={`${n} équipes`} active={nb === n} onPress={() => setNb(n)} />)}</Row>
      <Text style={st.label}>Durée</Text>
      <Row style={{ marginBottom: 12 }}>{[3, 4, 5, 6, 7].map((n) => <Chip key={n} label={`${n} jours`} active={days === n} onPress={() => setDays(n)} />)}</Row>
      <StartPicker value={start} onChange={setStart} />
      <P dim style={{ marginBottom: 10 }}>{size * nb} places. Les membres s'inscrivent depuis la page de la course.</P>
      <Button label="Lancer les inscriptions" color={C.khaki} onPress={async () => {
        const id = await rpc<string>('create_challenge', {
          p_mode: 'battle_royale', p_name: name.trim() || 'Course interne', p_team_size: size,
          p_duration_days: days, p_starts_at: iso(), p_nb_teams: nb,
        });
        onClose(); reload(); router.push(`/course/${id}`);
      }} />
    </Card>
  );
}

const st = StyleSheet.create({
  req: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, gap: 12, marginBottom: 12 },
  reqName: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  two: { flexDirection: 'row', gap: 8 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 8, paddingRight: 8 },
  acts: { flexDirection: 'row', gap: 14, marginTop: 3 },
  defi: { backgroundColor: C.panel, borderRadius: R.card, overflow: 'hidden', marginBottom: 18 },
  defiBand: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  defiDay: { fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, flexShrink: 1, ...wide(115) },
  more: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.accent, marginTop: 10 },
  act: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs, paddingVertical: 2 },
  capTag: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.khaki, letterSpacing: 0.4 },
  h: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  sub: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, marginTop: 4, marginBottom: 10 },
  memberName: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text },
  tag: { fontFamily: F.serif, fontWeight: '400', fontSize: FS.md, color: C.accent },
  explain: { borderRadius: R.card, padding: 20, gap: 10, marginTop: 28, marginBottom: 12 },
  explainTitle: { flex: 1, fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, lineHeight: 26, letterSpacing: -0.8, color: C.white, textTransform: 'uppercase', ...wide(125) },
  subHead: { fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, marginTop: 12, marginBottom: 8, ...wide(115) },
  cardTitle: { fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) },
  pending: { backgroundColor: C.panel, borderRadius: R.card, padding: 14, gap: 8, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: C.accent },
  clubStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  clubStat: { fontFamily: F.body, fontSize: FS.sm, color: C.dim },
  clubStatN: { fontFamily: F.body, fontWeight: '800', color: C.text },
  secteName: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.text, ...wide(120) },
  secteLink: {},
  label: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.text, marginBottom: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, paddingLeft: 16, paddingRight: 2, backgroundColor: C.bg },
  searchInput: { flex: 1, minHeight: 44, fontFamily: F.body, fontSize: FS.md, color: C.text, outlineStyle: 'none' } as object,
  drop: { maxHeight: 260, marginTop: 6, borderWidth: 1, borderColor: C.line, borderRadius: R.card, backgroundColor: C.bg },
  dropRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  dropLabel: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.text },
  dropSub: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 2 },
  dropEmpty: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, padding: 14 },
  cancelled: { borderWidth: 2, borderColor: C.danger },
});
