// Courses : ta course, celles ouvertes aux inscriptions (cartes à bandeau orange), et celles en cours à suivre.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, rowStyles as rs } from '../components/ClubStats';
import { StartPicker, useStart } from '../components/StartPicker';
import { RunInvites } from '../components/RunInvites';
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

/**
 * Carte d'une course à venir (refonte 01/12, validée par Geoffrey) : même bandeau orange que les sorties,
 * une jauge des inscrits à la place des cases de dossards, un seul bouton.
 */
function RaceCard({ name, startsAt, size, days, players, places, city, foot, action }: {
  name: string; startsAt: string; size: number; days: number; players: number; places: number; city?: string | null;
  foot: string; action: React.ReactNode;
}) {
  const d = new Date(startsAt);
  const left = places - players;
  const pct = Math.min(100, Math.round((players / Math.max(1, places)) * 100));
  return (
    <View style={s.card}>
      <View style={s.band}>
        <Text style={s.bandDay} numberOfLines={1}>DÉPART {d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase()}</Text>
        <Text style={s.bandHour}>{d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })}</Text>
      </View>
      <View style={{ padding: 16, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <Text style={[s.cardTitle, { flexShrink: 1 }]}>{name}</Text>
          <Text style={s.meta}>{city ? `${city}, ` : ''}{size} v {size}, {days} jours</Text>
        </View>
        <View style={s.gauge}><View style={[s.gaugeFill, { width: `${pct}%` }]} /></View>
        {/* « dernière place » sorti du bandeau : sur téléphone il coupait la date (audit 01/12) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {left > 0 && left <= 2 ? <Text style={s.hot}>{left === 1 ? 'DERNIÈRE PLACE' : '2 PLACES'}</Text> : null}
          <Text style={[s.meta, { flexShrink: 1 }]}>{players} coureur{players > 1 ? 's' : ''} sur {places}. {foot}</Text>
        </View>
        <View style={{ marginTop: 6 }}>{action}</View>
      </View>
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
          <Serif color={C.accent} style={{ marginTop: 8 }}>Des équipes équilibrées cumulent leurs km pendant 3 à 7 jours. Avec ou sans club, à ton rythme.</Serif>
        </View>
        <RoundButton label="Créer une course" onPress={() => setCreating(!creating)} icon={creating ? 'close' : 'plus'} />
      </View>

      {/* filtres : formats et durée dans la même rangée de puces */}
      <Row style={{ marginBottom: 18 }}>
        <Chip label="Toutes" active={size === null} onPress={() => setSize(null)} />
        {SIZES.map((n) => <Chip key={n} label={`${n} v ${n}`} active={size === n} onPress={() => setSize(size === n ? null : n)} />)}
        <Chip label={days ? `${days} jours` : 'Durée'} active={!!days || pickDays} onPress={() => setPickDays(!pickDays)} />
        {pickDays ? (
          <>
            <Chip label="Toutes durées" active={days === null} onPress={() => { setDays(null); setPickDays(false); }} />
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
          <View style={{ marginBottom: 10 }}>
            <H2 style={{ marginTop: 0, marginBottom: 4 }}>{mine.data!.length > 1 ? 'Tes courses' : 'Ta course'}</H2>
            <P dim style={{ marginBottom: 10 }}>Tu as ton dossard. Fais-la tourner : il faut 6 coureurs pour partir.</P>
            {mine.data!.map(({ challenge: c, players, places }) => (
              <RaceCard key={c.id} name={courseName(c)} startsAt={c.starts_at} size={c.team_size} days={c.duration_days} players={players} places={places}
                foot={players < 6 ? `Encore ${6 - players} pour partir, sinon elle est annulée.` : 'Assez de monde, départ à l\'heure.'}
                action={<Button label="Voir et partager" variant="ghost" onPress={() => router.push(`/course/${c.id}`)} />} />
            ))}
          </View>
        ) : null}
        <H2 style={{ marginTop: (mine.data?.length ?? 0) > 0 ? 18 : 0, marginBottom: 4 }}>Ouvertes aux inscriptions</H2>
        <P dim style={{ marginBottom: 10 }}>Prends un dossard : au départ, on fait des équipes équilibrées selon les km de chacun.</P>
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
        {shownOpen.map((c) => (
          <RaceCard key={c.id} name={courseName(c)} startsAt={c.starts_at} size={c.team_size} days={c.duration_days} city={cityOf(c.id)}
            players={c.players} places={c.players + c.places_left}
            foot={c.places_left <= 0 ? 'Complet.' : `${c.places_left} place${c.places_left > 1 ? 's' : ''} libre${c.places_left > 1 ? 's' : ''}.`}
            action={<Button label="Prendre un dossard" color={C.accent} disabled={c.places_left <= 0} onPress={() => join(c.id)} />} />
        ))}
      </>} right={<>
        {/* Courses en cours, à suivre en spectateur (retour de Geoffrey 30/11) */}
        {(live.data?.list.length ?? 0) > 0 ? (
          <View style={{ marginBottom: 18 }}>
            <H2 style={{ marginTop: 0, marginBottom: 4 }}>En ce moment</H2>
            <P dim style={{ marginBottom: 10 }}>Déjà parties : touche une course pour suivre le score en direct.</P>
            {live.data!.list.map((c) => {
              const teams = live.data!.scores.filter((t) => t.challenge_id === c.id).sort((a, b) => a.rank - b.rank);
              const lead = teams[0];
              return (
                <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Suivre ${courseName(c)}`} onPress={() => router.push(`/course/${c.id}`)}
                  style={({ pressed }) => [rs.row, pressed && { opacity: 0.6 }]}>
                  <Avatar pseudo={courseName(c)} color={lead ? universe(lead.team_color).deep : C.dark} ink={C.cream} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={rs.name} numberOfLines={1}>{courseName(c)}</Text>
                    <Text style={rs.meta} numberOfLines={1}>{teams.slice(0, 2).map((t) => `${t.team_name} ${km(t.total_m)}`).join(' · ')}{teams.length ? ' km · ' : ''}fin dans {timeLeft(c.ends_at)}</Text>
                  </View>
                  <Text style={[rs.kmU, { fontSize: FS.lg }]}>›</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {/* d'abord la compète ; en bas, pour qui veut juste courir (retour Geoffrey 01/12) */}
        <RunInvites />
      </>} />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 24, marginBottom: 22 },
  cardTitle: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(120) },
  card: { backgroundColor: C.panel, borderRadius: R.card, overflow: 'hidden', marginBottom: 14 },
  band: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bandDay: { flex: 1, fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, ...wide(115) },
  bandHour: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.cream, ...wide(120) },
  hot: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.cream, backgroundColor: C.dark, paddingHorizontal: 6, paddingVertical: 3, overflow: 'hidden' },
  meta: { fontFamily: F.body, fontSize: FS.sm, color: C.dim },
  gauge: { height: 8, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden', marginTop: 4 },
  gaugeFill: { height: 8, borderRadius: R.pill, backgroundColor: C.accent },
  empty: { paddingVertical: 28, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, gap: 12, marginBottom: 14 },
});
