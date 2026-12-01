// Courses ouvertes, DA Piste : onglets soulignés, une carte par course avec ses dossards.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StartPicker, useStart } from '../components/StartPicker';
import { Button, Card, Chip, Columns, Empty, ErrorText, H2, Input, Loading, Mono, P, Row, RoundButton, Screen, Serif, StatusBadge, Tabs, Title } from '../components/ui';
import { type Challenge, getMyChallenges, getTeamScores, useLoad } from '../lib/data';
import { courseName, dateTime, km, MODE_LABEL, timeLeft } from '../lib/format';
import { rpc, supabase } from '../lib/supabase';
import { universe } from '../lib/universes';
import { sameCity, useMyCity } from '../lib/city';
import { C, F, FS, R, wide } from '../lib/theme';

type Open = { id: string; name: string; team_size: number; duration_days: number; starts_at: string; players: number; places_left: number };

const SIZES = [3, 4, 5];
const DAYS = [3, 4, 5, 6, 7];

/** Étiquette en haut à droite : "3 PLACES", "DERNIÈRE PLACE"… */
function placesTag(left: number) {
  if (left <= 0) return { label: 'COMPLET', hot: false };
  if (left === 1) return { label: 'DERNIÈRE PLACE', hot: true };
  return { label: `${left} PLACES`, hot: false };
}

/**
 * Dossards : une ligne par couloir (équipe), une case par coureur.
 * Les équipes sont faites au départ (tirage équilibré) : on remplit simplement les places dans l'ordre.
 */
function Bibs({ size, players, places }: { size: number; players: number; places: number }) {
  const lanes = Math.max(2, Math.round(places / size));
  let filled = players;
  return (
    <View style={{ gap: 6 }} accessibilityLabel={`${players} coureurs inscrits sur ${places}`}>
      {Array.from({ length: lanes }, (_, i) => (
        <View key={i} style={s.lane}>
          <Text style={s.laneN}>{i + 1}</Text>
          {Array.from({ length: size }, (_, j) => {
            const taken = filled > 0;
            filled -= 1;
            return <View key={j} style={taken ? s.bibOn : s.bibOff} />;
          })}
        </View>
      ))}
    </View>
  );
}

export default function Courses() {
  const [size, setSize] = useState<number | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [pickDays, setPickDays] = useState(false);
  const [name, setName] = useState('');
  const { start, setStart, iso } = useStart();

  const { data, loading, error, reload } = useLoad(
    () => rpc<Open[]>('search_open_challenges', { p_team_size: size, p_duration_days: days }),
    [size, days],
  );
  // Les courses où tu es déjà inscrit (dont celles que tu as créées) : la recherche ne les montre pas
  // courses en cours que l'on peut suivre (ouvertes et missions divines), les plus proches de la fin d'abord
  const live = useLoad(async () => {
    const { data: list } = await supabase.from('challenges').select('*').eq('status', 'en_cours')
      .in('mode', ['ouverte', 'mission_divine']).order('ends_at').limit(8);
    const cs = (list ?? []) as Challenge[];
    return { list: cs, scores: await getTeamScores(cs.map((c) => c.id)) };
  });
  // ville de chaque course (colonne challenges.city, SQL à appliquer) : vide tant qu'elle n'existe pas
  const here = useMyCity();
  const [scope, setScope] = useState<'ville' | 'partout'>('ville');
  const cityMap = useLoad(async () => {
    const ids = (data ?? []).map((c) => c.id);
    if (!ids.length) return new Map<string, string>();
    const { data: rows } = await supabase.from('challenges').select('*').in('id', ids);
    return new Map(((rows ?? []) as { id: string; city?: string | null }[]).filter((r) => r.city).map((r) => [r.id, r.city!]));
  }, [data]);
  const cityOf = (id: string) => cityMap.data?.get(id) ?? null;
  const filterCity = !!here.active && scope === 'ville' && (cityMap.data?.size ?? 0) > 0;
  const shownOpen = (data ?? []).filter((c) => !filterCity || !cityOf(c.id) || sameCity(cityOf(c.id), here.active));
  const mine = useLoad(async () => (await getMyChallenges()).filter((m) => m.challenge.status === 'inscriptions' && m.challenge.mode === 'ouverte'));

  async function join(id: string) {
    await rpc('join_challenge', { p_challenge_id: id });
    router.push(`/course/${id}`);
  }

  async function create() {
    const s = size ?? 3;
    const d = days ?? 7;
    const id = await rpc<string>('create_challenge', {
      p_mode: 'ouverte',
      p_name: name.trim() || `Course ${s} contre ${s}, ${d} jours`,
      p_team_size: s, p_duration_days: d, p_starts_at: iso(),
    });
    // la course prend ta ville (là où tu es) : pour que les coureurs du coin la trouvent et puissent se retrouver
    if (here.active) await rpc('set_challenge_city', { p_challenge_id: id, p_city: here.active }).catch(() => {});
    router.push(`/course/${id}`);
  }

  return (
    <Screen>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Title reserve={60}>Courses</Title>
          <Serif color={C.accent} style={{ marginTop: 8 }}>Pour le fun : des équipes équilibrées cumulent des km pendant 3 à 7 jours. Avec ou sans club, à ton rythme.</Serif>
        </View>
        <RoundButton label="Créer une course" onPress={() => setCreating(!creating)} icon={creating ? 'close' : 'plus'} />
      </View>

      <Tabs
        items={[{ id: null, label: 'Toutes' }, ...SIZES.map((n) => ({ id: n as number | null, label: `${n} v ${n}` }))]}
        value={size} onChange={setSize}
      />
      {/* Durée : une seule puce repliée (audit 30/11 : 3 lignes de puces cachaient les courses sur téléphone) */}
      <Row style={{ marginTop: 12, marginBottom: 18 }}>
        <Chip label={days ? `Durée : ${days} jours` : 'Durée : toutes'} active={!!days || pickDays} onPress={() => setPickDays(!pickDays)} />
        {pickDays ? (
          <>
            <Chip label="Toutes" active={days === null} onPress={() => { setDays(null); setPickDays(false); }} />
            {DAYS.map((n) => <Chip key={n} label={`${n} j`} active={days === n} onPress={() => { setDays(n); setPickDays(false); }} />)}
          </>
        ) : null}
      </Row>

      <Columns ratio={1.2} left={<>
        {creating ? (
          <Card>
            <Text style={s.cardTitle}>Nouvelle course ouverte</Text>
            <P dim style={{ marginVertical: 8 }}>Format : {size ?? 3} contre {size ?? 3}, {days ?? 7} jours. Change la taille avec les onglets, la durée juste en dessous.</P>
            <Input label="Nom de la course (facultatif)" value={name} onChangeText={setName} placeholder="Ex : Les fous du dimanche" />
            <P dim style={{ marginBottom: 12 }}>Les noms des équipes (Les Fusées, Les Météores…) sont tirés au sort au départ, en même temps que les équipes : pas de nom moqueur possible.</P>
            <StartPicker value={start} onChange={setStart} />
            <Button label="Créer et prendre un dossard" color={C.accent} onPress={create} />
          </Card>
        ) : null}

        {(mine.data?.length ?? 0) > 0 ? (
          <View style={{ marginBottom: 18 }}>
            <H2 style={{ marginTop: 0 }}>Tes courses en attente</H2>
            {mine.data!.map(({ challenge: c, players, places }) => (
              <View key={c.id} style={s.race}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{courseName(c)}</Text>
                    <Mono style={{ marginTop: 4, fontWeight: '500', fontSize: FS.sm }}>{c.team_size} contre {c.team_size}, {c.duration_days} jours, départ {dateTime(c.starts_at)}</Mono>
                  </View>
                  <View style={s.tag}><Text style={s.tagText}>{players}/{places}</Text></View>
                </Row>
                <Bibs size={c.team_size} players={players} places={places} />
                <Mono style={{ fontWeight: '500' }}>Équipes et noms d'équipe tirés au sort au départ.</Mono>
                <P dim>{players < 6 ? `Encore ${6 - players} coureur${6 - players > 1 ? 's' : ''} minimum avant le départ, sinon elle sera annulée. Partage-la !` : 'Assez de monde : la course partira à l\'heure.'}</P>
                <Button label="Voir la course" variant="ghost" onPress={() => router.push(`/course/${c.id}`)} />
              </View>
            ))}
          </View>
        ) : null}
        {loading ? <Loading /> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {here.active && (cityMap.data?.size ?? 0) > 0 ? (
          <Row style={{ marginBottom: 12 }}>
            <Chip label={`À ${here.active}`} active={scope === 'ville'} onPress={() => setScope('ville')} />
            <Chip label="Partout" active={scope === 'partout'} onPress={() => setScope('partout')} />
          </Row>
        ) : null}
        {data && shownOpen.length === 0 ? (
          <View style={s.empty}>
            <Serif size={28}>Pas d'autre course ouverte{size ? ` en ${size} contre ${size}` : ''}{days ? ` sur ${days} jours` : ''} à rejoindre pour l'instant.</Serif>
            <P dim style={{ marginBottom: 10 }}>Lance la tienne : il faut 6 coureurs pour partir, partage-la à tes potes.</P>
            <Button label="Lancer la tienne" color={C.accent} style={{ alignSelf: 'flex-start' }} onPress={() => setCreating(true)} />
          </View>
        ) : null}
        {shownOpen.map((c) => {
          const tag = placesTag(c.places_left);
          const places = c.players + c.places_left;
          return (
            <View key={c.id} style={s.race}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{courseName(c)}</Text>
                  <Mono style={{ marginTop: 4, fontWeight: '500', fontSize: FS.sm }}>{cityOf(c.id) ? `${cityOf(c.id)}, ` : ''}{c.team_size} contre {c.team_size}, {c.duration_days} jours, départ {dateTime(c.starts_at)}</Mono>
                </View>
                <View style={[s.tag, tag.hot && { backgroundColor: C.accent }]}>
                  <Text style={[s.tagText, tag.hot && { color: C.white }]}>{tag.label}</Text>
                </View>
              </Row>
              <Bibs size={c.team_size} players={c.players} places={places} />
              <Button label="Prendre un dossard" disabled={c.places_left <= 0} onPress={() => join(c.id)} />
            </View>
          );
        })}
        {data && data.length > 0 ? <Button label="Actualiser" variant="ghost" color={C.dim} small style={{ alignSelf: 'flex-start' }} onPress={reload} /> : null}
      </>} right={<>
        {/* Courses en cours, à suivre en spectateur (retour de Geoffrey 30/11) */}
        {(live.data?.list.length ?? 0) > 0 ? (
          <View style={{ marginBottom: 18 }}>
            <H2 style={{ marginTop: 0 }}>Courses en cours</H2>
            <Serif color={C.dim} size={17} style={{ marginBottom: 10 }}>Déjà parties, on ne peut plus s'y inscrire. Touche pour suivre le score en direct.</Serif>
            {live.data!.list.map((c) => {
              const teams = live.data!.scores.filter((t) => t.challenge_id === c.id).sort((a, b) => a.rank - b.rank);
              return (
                <Card key={c.id} onPress={() => router.push(`/course/${c.id}`)}>
                  <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                    <Text style={[s.cardTitle, { flex: 1 }]} numberOfLines={2}>{courseName(c)}</Text>
                    <StatusBadge status="en_cours" />
                  </Row>
                  <View style={{ marginTop: 10, gap: 6 }}>
                    {teams.slice(0, 3).map((t, i) => (
                      <Row key={t.team_id} style={{ flexWrap: 'nowrap', gap: 10 }}>
                        <View style={{ width: 10, height: 10, backgroundColor: universe(t.team_color).deep }} />
                        <Text style={[s.liveTeam, i === 0 && { fontWeight: '800' }]} numberOfLines={1}>{t.team_name}</Text>
                        <Text style={s.liveKm}>{km(t.total_m)} km</Text>
                      </Row>
                    ))}
                  </View>
                  <Mono style={{ marginTop: 10, fontWeight: '500' }}>{MODE_LABEL[c.mode]}, fin dans {timeLeft(c.ends_at)}</Mono>
                </Card>
              );
            })}
          </View>
        ) : null}
        <Empty>Au départ, on fait des équipes équilibrées (forts et débutants mélangés) selon les km de chacun. Tu ne choisis pas tes coéquipiers : tu cours.</Empty>
      </>} />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 24, marginBottom: 22 },
  cardTitle: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(120) },
  race: { backgroundColor: C.panel, borderRadius: R.card, padding: 18, gap: 16, marginBottom: 14 },
  tag: { backgroundColor: C.panel2, paddingHorizontal: 8, paddingVertical: 6 },
  tagText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.text, ...wide(115) },
  lane: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  laneN: { width: 22, fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.accent, ...wide(125) },
  bibOn: { width: 40, height: 30, backgroundColor: C.dark },
  bibOff: { width: 40, height: 30, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.dim },
  liveTeam: { flex: 1, fontFamily: F.body, fontWeight: '600', fontSize: FS.sm, color: C.text },
  liveKm: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.text },
  empty: { paddingVertical: 28, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, gap: 12, marginBottom: 14 },
});
