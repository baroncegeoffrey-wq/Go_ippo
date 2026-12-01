// Classement des sectes (retour de Geoffrey 30/11) : par km (30 derniers jours) ou par victoires
// (missions divines gagnées), dans ta ville ou dans toute la France. Ta secte est surlignée.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { sameCity, useClubCities, useMyCity } from '../lib/city';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { universe } from '../lib/universes';
import { Chip, ErrorText, Loading, P, Row, Serif, Tabs } from './ui';

type Line = { id: string; name: string; color: string; city: string | null; members_count: number; km_30d: number; wins: number; missions: number; is_mine: boolean; my_city: string | null };

export function SecteRanking() {
  const raw = useLoad(() => rpc<Line[]>('secte_ranking'));
  const chosen = useClubCities();
  const me = useMyCity();
  const { loading, error } = raw;
  // la ville choisie par chaque capitaine passe avant la ville devinée depuis les runs ; ta ville active avant la devinette
  const data = raw.data?.map((l) => ({ ...l, city: chosen.data?.get(l.id) ?? l.city, my_city: me.active ?? l.my_city }));
  // total depuis la création du club, à côté des 30 jours (demande de Geoffrey, 30/11)
  const totals = useLoad(() => rpc<{ secte_id: string; total_m: number }[]>('club_totals'));
  const totalOf = (id: string) => totals.data?.find((t) => t.secte_id === id)?.total_m ?? null;
  const [by, setBy] = useState<'km' | 'wins'>('km');
  const myCity = data?.[0]?.my_city ?? null;
  const [scope, setScope] = useState<'ville' | 'france' | null>(null);
  const where = scope ?? (myCity ? 'ville' : 'france');

  const all = [...(data ?? [])].sort((a, b) =>
    by === 'km' ? b.km_30d - a.km_30d || b.wins - a.wins : b.wins - a.wins || b.km_30d - a.km_30d);
  const list = where === 'ville' && myCity ? all.filter((l) => sameCity(l.city, myCity)) : all;
  // rang avec ex aequo : même valeur, même rang
  const val = (l: Line) => (by === 'km' ? l.km_30d : l.wins);
  const ranks = list.map((l, i) => (i > 0 && val(l) === val(list[i - 1]) ? null : i + 1));
  for (let i = 1; i < ranks.length; i++) if (ranks[i] === null) ranks[i] = ranks[i - 1];
  const rankIn = (arr: Line[]) => {
    const i = arr.findIndex((l) => l.is_mine);
    if (i < 0) return null;
    return arr.filter((l) => val(l) > val(arr[i])).length + 1;
  };
  const mine = (data ?? []).find((l) => l.is_mine);
  const inCity = myCity ? rankIn(all.filter((l) => sameCity(l.city, myCity))) : null;
  const inFrance = rankIn(all);

  return (
    <View>
      <Tabs items={[{ id: 'km' as const, label: 'Km (30 jours)' }, { id: 'wins' as const, label: 'Victoires' }]} value={by} onChange={setBy} />
      <Row style={{ marginTop: 12, marginBottom: 10 }}>
        {myCity ? <Chip label={myCity} active={where === 'ville'} onPress={() => setScope('ville')} /> : null}
        <Chip label="France" active={where === 'france'} onPress={() => setScope('france')} />
      </Row>
      {mine ? (
        <Serif color={C.accent} style={{ marginBottom: 12 }}>
          {mine.name} : {inCity ? `${inCity}${inCity === 1 ? 're' : 'e'} à ${myCity}, ` : ''}{inFrance}{inFrance === 1 ? 're' : 'e'} en France.
        </Serif>
      ) : null}
      {loading ? <Loading /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ScrollView style={{ maxHeight: 64 * 8 }} nestedScrollEnabled>
        {list.map((l, i) => (
          <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={`${l.name}, ${ranks[i]}e`}
            onPress={() => router.push(l.is_mine ? '/secte' : `/secte/${l.id}`)} style={[s.row, l.is_mine && s.mine]}>
            <Text style={[s.n, l.is_mine && { color: C.cream }]}>{ranks[i]}</Text>
            <View style={[s.sw, { backgroundColor: universe(l.color).deep }]} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[s.name, l.is_mine && { color: C.cream }]} numberOfLines={2}>{l.name}</Text>
              <Text style={[s.meta, l.is_mine && { color: C.dimOnDark }]} numberOfLines={1}>
                {l.city ?? 'ville inconnue'}, {l.members_count} membre{l.members_count > 1 ? 's' : ''}{totalOf(l.id) !== null ? `, ${Math.round(totalOf(l.id)! / 1000).toLocaleString('fr-FR')} km depuis le début` : ''}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[s.val, l.is_mine && { color: C.cream }]}>{by === 'km' ? `${l.km_30d.toLocaleString('fr-FR')} km` : `${l.wins} victoire${l.wins > 1 ? 's' : ''}`}</Text>
              <Text style={[s.meta, l.is_mine && { color: C.dimOnDark }]}>{by === 'km' ? `${l.wins} victoire${l.wins > 1 ? 's' : ''}` : `${l.missions} défi${l.missions > 1 ? 's' : ''} joué${l.missions > 1 ? 's' : ''}`}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {!loading && list.length === 0 ? <P dim>Aucun club classé ici pour l'instant.</P> : null}
      <P dim style={{ marginTop: 10 }}>Km : ceux des membres actuels sur 30 jours (le total depuis la création du club est sous son nom). Victoires : défis entre clubs gagnés. La ville d'un club : là où ses membres courent le plus.</P>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  mine: { backgroundColor: C.dark, borderRadius: R.sq, borderBottomColor: C.dark },
  n: { width: 30, fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.accent, ...wide(125) },
  sw: { width: 12, height: 36, borderRadius: R.sq },
  name: { fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) },
  meta: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 2 },
  val: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text },
});
