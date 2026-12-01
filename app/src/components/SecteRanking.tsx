// Classement des sectes (retour de Geoffrey 30/11) : par km (30 derniers jours) ou par victoires
// (missions divines gagnées), dans ta ville ou dans toute la France. Ta secte est surlignée.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { sameCity, useClubCities, useMyCity } from '../lib/city';
import { rpc } from '../lib/supabase';
import { C } from '../lib/theme';
import { universe } from '../lib/universes';
import { Avatar, MemberBoard, ordinal, rowStyles } from './ClubStats';
import { Chip, ErrorText, Loading, P, Row, ScrollList, Tabs } from './ui';

type Line = { id: string; name: string; color: string; city: string | null; members_count: number; km_30d: number; wins: number; missions: number; is_mine: boolean; my_city: string | null };

export function SecteRanking({ me: meId }: { me?: string }) {
  const raw = useLoad(() => rpc<Line[]>('secte_ranking'));
  const chosen = useClubCities();
  const me = useMyCity();
  const { loading, error } = raw;
  // la ville choisie par chaque capitaine passe avant la ville devinée depuis les runs ; ta ville active avant la devinette
  const data = raw.data?.map((l) => ({ ...l, city: chosen.data?.get(l.id) ?? l.city, my_city: me.active ?? l.my_city }));
  // total depuis la création du club, à côté des 30 jours (demande de Geoffrey, 30/11)
  const totals = useLoad(() => rpc<{ secte_id: string; total_m: number }[]>('club_alltime_km'));
  const totalOf = (id: string) => totals.data?.find((t) => t.secte_id === id)?.total_m ?? null;
  const [by, setBy] = useState<'club' | 'km' | 'wins'>('club');
  const myCity = data?.[0]?.my_city ?? null;
  const [scope, setScope] = useState<'ville' | 'france' | null>(null);
  const where = scope ?? (myCity ? 'ville' : 'france');

  const all = [...(data ?? [])].sort((a, b) =>
    by !== 'wins' ? b.km_30d - a.km_30d || b.wins - a.wins : b.wins - a.wins || b.km_30d - a.km_30d);
  const list = where === 'ville' && myCity ? all.filter((l) => sameCity(l.city, myCity)) : all;
  // rang avec ex aequo : même valeur, même rang
  const val = (l: Line) => (by !== 'wins' ? l.km_30d : l.wins);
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

  const intro = by === 'club'
    ? 'Qui tire le club ces 30 derniers jours. Seuls les km comptent, jamais l\'allure : chaque sortie fait avancer.'
    : by === 'km'
      ? 'Les clubs classés sur les km de leurs membres ces 30 derniers jours. Touche un club pour le voir.'
      : 'Les clubs classés sur leurs défis gagnés contre d\'autres clubs.';
  return (
    <View>
      <Tabs items={[{ id: 'club' as const, label: 'Dans le club' }, { id: 'km' as const, label: 'Clubs : km' }, { id: 'wins' as const, label: 'Clubs : victoires' }]} value={by} onChange={setBy} />
      <P dim style={{ marginTop: 12, marginBottom: 10 }}>{intro}</P>
      {by === 'club' ? <MemberBoard me={meId} /> : (<>
        <Row style={{ marginBottom: 10 }}>
          {myCity ? <Chip label={myCity} active={where === 'ville'} onPress={() => setScope('ville')} /> : null}
          <Chip label="France" active={where === 'france'} onPress={() => setScope('france')} />
        </Row>
        {mine ? (
          <Text style={st.me}>
            {mine.name} : {inCity ? `${ordinal(inCity)} à ${myCity}, ` : ''}{inFrance ? `${ordinal(inFrance)} en France` : ''}.
          </Text>
        ) : null}
        {loading ? <Loading /> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <ScrollList items={list.map((l, i) => ({ l, rank: ranks[i]! }))} keyOf={(x) => x.l.id} rows={5} rowH={60} render={({ l, rank }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`${l.name}, ${rank}e`}
            onPress={() => router.push(l.is_mine ? '/secte' : `/secte/${l.id}`)} style={({ pressed }) => [st.row, l.is_mine && st.rowMe, pressed && { opacity: 0.6 }]}>
            <Text style={[st.rk, rank > 3 && { color: C.dim }]} numberOfLines={1}>{rank}</Text>
            <Avatar pseudo={l.name} color={universe(l.color).deep} ink={C.cream} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                <Text style={st.name} numberOfLines={1}>{l.name}</Text>
                {l.is_mine ? <Text style={st.tag}>ton club</Text> : null}
              </View>
              <Text style={st.meta} numberOfLines={1}>
                {l.city ?? 'ville inconnue'}, {l.members_count} membre{l.members_count > 1 ? 's' : ''}{totalOf(l.id) !== null ? `, ${Math.round(totalOf(l.id)! / 1000).toLocaleString('fr-FR')} km au total` : ''}
              </Text>
            </View>
            <Text style={st.km}>{by === 'km' ? l.km_30d.toLocaleString('fr-FR') : l.wins}<Text style={st.kmU}>{by === 'km' ? ' km' : ` victoire${l.wins > 1 ? 's' : ''}`}</Text></Text>
          </Pressable>
        )} />
        {!loading && list.length === 0 ? <P dim>Aucun club classé ici pour l'instant.</P> : null}
        <P dim style={{ marginTop: 10 }}>La ville d'un club : celle choisie par son capitaine, sinon là où ses membres courent le plus.</P>
      </>)}
    </View>
  );
}

const st = rowStyles;
