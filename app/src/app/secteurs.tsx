// Secteurs, DA Piste.
// Ordre (retour de Geoffrey, 30/11) : le classement noir d'abord, puis la carte de chaleur, puis les 5 villes les plus en feu.
// Carte : sans filtre, une case par ville ; filtré sur Paris, Lyon ou Marseille, une case par arrondissement.
// Les autres villes ne sont pas découpées (le secteur, c'est la ville).
// Par défaut on voit TOUT (toutes les villes). Pour filtrer : la barre de recherche en bas, au-dessus des onglets
// (à portée de pouce). On tape, on touche une ville, ça filtre ; la croix remet tout.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Chip, Columns, DataPanel, Empty, ErrorText, H2, Icon, Loading, Mono, Row, Screen, Serif, Title } from '../components/ui';
import { useNavHeight } from '../components/NavBar';
import { Avatar, rowStyles as rs } from '../components/ClubStats';
import { useAuth } from '../lib/auth';
import { sameCity, useMyCity } from '../lib/city';
import { useLoad } from '../lib/data';
import { km } from '../lib/format';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';

type Runner = { user_id: string; pseudo: string; total_m: number; runs_count: number; rank: number };
type District = { city: string; district: string; runners: number; zone_m: number; top: Runner[] };
type Legends = {
  cities: { city: string; user_id: string; pseudo: string; total_m: number }[];
  districts: District[];
  mine: { city: string; district: string | null; rank: number; total_m: number }[];
};

const open = (id: string) => router.push(`/profil/${id}`);

/** Couleur selon la part de km par rapport au plus chaud : du sable au rouge brûlé */
const HEAT = [['#E2DCCB', C.text], ['#E3A68A', C.text], ['#D46A4E', C.text], ['#C7432C', C.white], ['#7C2416', C.white]] as const;
function heat(m: number, max: number) {
  const r = max > 0 ? m / max : 0;
  return HEAT[r >= 0.85 ? 4 : r >= 0.6 ? 3 : r >= 0.35 ? 2 : r >= 0.15 ? 1 : 0];
}


/** Recherche sans accents ni majuscules : "creteil" trouve "Créteil" */
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export default function Secteurs() {
  const [picked, setPicked] = useState<string | null>(null); // null = ta ville, sinon la plus chaude
  const [sel, setSel] = useState<string | null>(null);         // null = la ville entière, sinon un arrondissement
  const [rq, setRq] = useState('');                             // recherche d'un coureur dans le classement
  const { session } = useAuth();
  const me = session?.user.id;
  const navH = useNavHeight();
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const { data, loading, error } = useLoad(() => rpc<Legends>('zone_legends'));
  const { width } = useWindowDimensions();
  const cols = width >= 700 ? 6 : 4;

  const all = data?.districts ?? [];
  // Km cumulés par ville = somme de ses quartiers ; les villes triées de la plus chaude à la plus calme
  const totals = new Map<string, number>();
  all.forEach((d) => totals.set(d.city, (totals.get(d.city) ?? 0) + d.zone_m));
  const cities = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const mine = [...(data?.mine ?? [])].sort((a, b) => a.rank - b.rank);
  // Retour de Geoffrey (30/11) : la page « toutes les villes » était vide. On ouvre directement sur ta ville
  // (là où tu es le mieux classé), sinon la plus chaude. La barre du bas sert à changer de ville.
  // d'abord la ville que tu représentes (ou celle où tu es en déplacement), sinon celle où tu es le mieux classé
  const here = useMyCity();
  const activeCity = here.active ? cities.find((c) => sameCity(c, here.active)) : undefined;
  const myCity = activeCity ?? mine.find((m) => totals.has(m.city))?.city;
  const city = picked && totals.has(picked) ? picked : myCity ?? cities[0] ?? null;
  const matches = q.trim() ? cities.filter((c) => norm(c).includes(norm(q))).slice(0, 6) : [];

  const districts = all.filter((d) => !city || d.city === city).sort((a, b) => b.zone_m - a.zone_m);
  const manyDistricts = districts.length > 1;
    const key = (d: District) => `${d.city}|${d.district}`;
  const zone = sel ? districts.find((d) => key(d) === sel) ?? null : null;
  const zoneName = zone && zone.district !== zone.city ? zone.district : null;
  // classement complet du secteur affiché (la ville entière ou un arrondissement), tous les coureurs
  const full = useLoad(async () => (city ? rpc<Runner[]>('zone_full_ranking', { p_city: city, p_district: zoneName }) : []), [city, zoneName]);

  // Top 5 fixe (retour Max 01/12) : avant, la ville affichée sortait de la liste et les rangs bougeaient au clic
  // (Gentilly n°1 cliqué => Paris devenait n°1). Maintenant le classement ne bouge pas, la ville affichée est surlignée.
  const top5 = cities.slice(0, 5);
  const maxCity = totals.get(cities[0]) ?? 0;
  const gods = new Map((data?.cities ?? []).map((c) => [c.city, c]));

  function pickCity(c: string | null) { setPicked(c); setSel(null); setQ(''); setRq(''); }

  /** Idée Local Legends (Strava) : combien de km il te manque pour la couronne du secteur affiché */
  const list = full.data ?? [];
  const god = list[0];
  const meRow = list.find((r) => r.user_id === me);
  // ton : bienveillant mais compétitif (décision de Geoffrey, 01/12 à 4h) ; on garde la couronne et « détrôner »
  const gap = !god ? null : !meRow ? `Lance un run qui démarre à ${zoneName ?? city} pour entrer dans ce classement.`
    : meRow.rank === 1 ? 'Tu règnes ici. Tiens la couronne !'
    : `Il te manque ${km(god.total_m - meRow.total_m + 1)} km pour détrôner ${god.pseudo}.`;
  const shown = rq.trim() ? list.filter((r) => norm(r.pseudo).includes(norm(rq))) : list.slice(1);
  /** pour « Mes positions » : écart avec la couronne d'un secteur où je suis classé */
  const zoneOf = (c: string, d: string | null) => all.find((z) => z.city === c && z.district === (d ?? c));

  const ranking = city ? (
    <DataPanel style={{ gap: 14 }}>
      <View>
        <Serif color="#E3A68A">{zoneName ? `Légende du ${zoneName}` : `Légende de ${city}`}</Serif>
        {god ? (
          <Pressable accessibilityRole="button" onPress={() => open(god.user_id)}>
            <Text style={s.god} numberOfLines={1} adjustsFontSizeToFit>{god.pseudo.toUpperCase()}</Text>
          </Pressable>
        ) : full.loading ? <Loading /> : null}
        {god ? <Text style={s.godMeta}>{km(god.total_m)} km en 30 jours, {list.length} coureur{list.length > 1 ? 's' : ''} classé{list.length > 1 ? 's' : ''}</Text> : null}
        {gap ? <Text style={s.gap}>{gap}</Text> : null}
      </View>
      {list.length > 1 ? (
        <View>
          {/* tous les coureurs du secteur : on fait défiler dans le cadre, ou on cherche un pseudo */}
          <View style={s.rq}>
            <TextInput value={rq} onChangeText={setRq} placeholder="Chercher un coureur…" placeholderTextColor={C.dimOnDark}
              accessibilityLabel="Chercher un coureur dans ce classement" autoCorrect={false} style={s.rqInput} />
            {rq ? <Pressable accessibilityRole="button" accessibilityLabel="Effacer" onPress={() => setRq('')} hitSlop={8}><Icon name="close" size={18} color={C.cream} /></Pressable> : null}
          </View>
          <ScrollView style={{ maxHeight: 48 * 6 }} nestedScrollEnabled>
            {shown.length === 0 ? <Text style={[s.godMeta, { paddingVertical: 12 }]}>Personne à ce nom dans ce classement.</Text> : null}
            {shown.map((r) => (
              <Pressable key={r.user_id} accessibilityRole="button" onPress={() => open(r.user_id)} style={[s.rankRow, r.user_id === me && s.rankMe]}>
                <Text style={s.rankN}>{r.rank}</Text>
                <Text style={s.rankName} numberOfLines={1}>{r.pseudo}{r.user_id === me ? ' (toi)' : ''}</Text>
                <Text style={s.rankKm}>{km(r.total_m)} km</Text>
              </Pressable>
            ))}
          </ScrollView>
          {meRow && meRow.rank > 7 && !rq ? (
            <Text style={[s.godMeta, { marginTop: 8 }]}>Toi : {meRow.rank}e, {km(meRow.total_m)} km</Text>
          ) : null}
        </View>
      ) : null}
    </DataPanel>
  ) : null;

  const tilesMax = Math.max(0, ...districts.map((d) => d.zone_m));
  const map = city && manyDistricts ? (
    <View style={{ marginTop: 26 }}>
      <H2 style={{ marginTop: 0 }}>Les arrondissements de {city}</H2>
      <Serif size={17} color={C.dim} style={{ marginBottom: 12 }}>
        Chaque case est un arrondissement, le chiffre ses km courus en 30 jours. Touche une case pour voir son classement.
      </Serif>
      <Row style={{ marginBottom: 10 }}>
        <Chip label={`Tout ${city}`} active={!zone} onPress={() => setSel(null)} />
        {zone ? <Chip label={`${zone.district} ×`} active onPress={() => setSel(null)} /> : null}
      </Row>
      <View style={s.grid} accessibilityLabel={`Carte des arrondissements de ${city}`}>
        {districts.map((d) => {
          const [bg, ink] = heat(d.zone_m, tilesMax);
          const on = !!zone && key(zone) === key(d);
          return (
            <Pressable key={key(d)} onPress={() => { setSel(on ? null : key(d)); setRq(''); }} accessibilityRole="button" accessibilityState={{ selected: !!on }}
              accessibilityLabel={`${d.district}, ${km(d.zone_m)} km`}
              style={[s.tile, { backgroundColor: bg, width: `${100 / cols - 1.2}%` as `${number}%` }, on && s.tileOn]}>
              <Text style={[s.tileName, { color: ink }]} numberOfLines={1}>{d.district}</Text>
              <Text style={[s.tileKm, { color: ink }]}>{Math.round(d.zone_m / 1000)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={s.legend}>
        <Mono style={{ fontWeight: '500' }}>Calme</Mono>
        <View style={s.legendBar}>{HEAT.map(([c]) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}</View>
        <Mono style={{ fontWeight: '500' }}>En feu</Mono>
      </View>
    </View>
  ) : null;

  const positions = mine.length > 0 ? (
    <>
      <H2 style={{ marginTop: 28 }}>Mes positions</H2>
      <Row>
        {mine.map((m) => (
          <View key={`${m.city}-${m.district}`} style={[s.pos, m.rank === 1 && { backgroundColor: C.accent, borderColor: C.accent }]}>
            <Text style={[s.posRank, m.rank === 1 && { color: C.white }]}>{m.rank === 1 ? '1er' : `${m.rank}e`}</Text>
            <Mono style={m.rank === 1 ? { color: C.white } : { color: C.text }}>
              {m.district ?? m.city}, {km(m.total_m)} km
              {m.rank > 1 && zoneOf(m.city, m.district)?.top[0] ? `, à ${km(zoneOf(m.city, m.district)!.top[0].total_m - m.total_m + 1)} km de la couronne` : ''}
            </Mono>
          </View>
        ))}
      </Row>
    </>
  ) : null;

  const hotCities = top5.length > 0 ? (
    <>
      <H2 style={{ marginTop: width < 980 ? 28 : 0 }}>Les autres villes</H2>
      <Serif color={C.accent} style={{ marginBottom: 10 }}>Le top 5 des villes sur 30 jours. Touche une ville pour voir son classement.</Serif>
      {myCity && city !== myCity ? (
        <Row style={{ marginBottom: 10 }}><Chip label={`Revenir à ${myCity}`} onPress={() => pickCity(myCity)} /></Row>
      ) : null}
      {top5.map((c, i) => {
        const total = totals.get(c) ?? 0;
        const [bg, ink] = heat(total, maxCity);
        const god = gods.get(c);
        const on = c === city;
        return (
          <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Voir ${c}`} onPress={() => pickCity(c)} accessibilityState={{ selected: on }} style={({ pressed }) => [rs.row, on && rs.rowMe, pressed && { opacity: 0.6 }]}>
            {/* même ligne que les classements du club (retour Geoffrey 01/12 : tout harmoniser) */}
            <Text style={[rs.rk, i >= 3 && { color: C.dim }]}>{i + 1}</Text>
            <Avatar pseudo={c} color={bg} ink={ink} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={rs.name} numberOfLines={1}>{c}</Text>
                {on ? <Text style={rs.tag}>affichée</Text> : null}
              </View>
              <Text style={rs.meta}>{String(Math.round(total / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} km au total</Text>
            </View>
            {god ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Profil de ${god.pseudo}`} onPress={() => open(god.user_id)} style={{ alignItems: 'flex-end' }}>
                <Text style={rs.km}>{god.pseudo}</Text>
                <Text style={rs.meta}>légende, {km(god.total_m)} km</Text>
              </Pressable>
            ) : null}
          </Pressable>
        );
      })}
      <Serif size={17} color={C.dim} style={{ marginTop: 14 }}>Le lieu d'un run, c'est son point de départ. Profils publics uniquement.</Serif>
    </>
  ) : null;

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={{ paddingTop: 24 }}>
          <Title>Quartiers</Title>
          <Serif color={C.accent} style={{ marginTop: 8, marginBottom: 22 }}>
            {city ? `${city} : qui règne ici ?` : 'Le plus de km sur 30 jours devient la légende.'}{'\n'}<Text style={{ color: C.dim, fontSize: 17 }}>Chaque run compte pour le quartier où il démarre. Pour le fun, rien d'obligatoire.</Text>
          </Serif>
        </View>

        {loading ? <Loading /> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {!loading && all.length === 0 ? <Empty>Aucun run localisé pour l'instant.</Empty> : null}

        {city ? (
          <Columns ratio={1.1} left={<>{ranking}{map}{width < 980 ? positions : null}</>} right={<>{hotCities}{width >= 980 ? positions : null}</>} />
        ) : null}
        {cities.length > 1 ? <View style={{ height: 64 }} /> : null}
      </Screen>

      {cities.length > 1 ? (
        <View style={[s.cityBar, { bottom: navH }]}>
          {q.trim() ? (
            <View style={s.suggest} accessibilityRole="list">
              {matches.length === 0 ? <Text style={s.suggestEmpty}>Aucune ville avec des runs pour « {q.trim()} »</Text> : null}
              {matches.map((c) => (
                <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Filtrer sur ${c}`} onPress={() => pickCity(c)} style={s.suggestRow}>
                  <Text style={s.suggestCity}>{c}</Text>
                  <Text style={s.cityMeta}>{Math.round((totals.get(c) ?? 0) / 1000)} km</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {(
            <View style={[s.searchBox, focus && { borderColor: C.accent }]}>
              <TextInput value={q} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChangeText={setQ} placeholder="Changer de ville…" placeholderTextColor={C.dim}
                accessibilityLabel="Chercher une ville" autoCorrect={false} returnKeyType="search"
                onSubmitEditing={() => { if (matches[0]) pickCity(matches[0]); }} style={s.searchInput} />
              {q ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" onPress={() => setQ('')} style={s.clear}>
                  <Icon name="close" size={18} color={C.bg} />
                </Pressable>
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tile: { height: 64, borderRadius: R.sq, padding: 7, justifyContent: 'space-between' },
  tileOn: { borderWidth: 3, borderColor: C.text },
  tileName: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs },
  tileKm: { fontFamily: F.display, fontWeight: '900', fontSize: FS.sm, ...wide(120) },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  legendBar: { flex: 1, height: 6, flexDirection: 'row' },
  god: { fontFamily: F.display, fontWeight: '900', fontSize: FS.hero, lineHeight: 46, letterSpacing: -1.8, color: C.cream, marginTop: 2, ...wide(125) },
  gap: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.cream, marginTop: 10 },
  godMeta: { fontFamily: F.body, fontSize: FS.sm, color: C.dimOnDark, marginTop: 6 },
  rq: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: C.darkLine, borderRadius: R.pill, paddingHorizontal: 14, minHeight: 42, marginBottom: 6 },
  rqInput: { flex: 1, minHeight: 40, fontFamily: F.body, fontSize: FS.sm, color: C.cream, outlineStyle: 'none' } as object,
  rankMe: { backgroundColor: C.darkLine, marginHorizontal: -8, paddingHorizontal: 8 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48, borderTopWidth: 1, borderTopColor: C.darkLine },
  rankN: { width: 40, textAlign: 'left', fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.accent, ...wide(125) },
  rankName: { flex: 1, fontFamily: F.body, fontWeight: '600', fontSize: FS.md, color: C.cream },
  rankKm: { fontFamily: F.body, fontSize: FS.sm, color: C.cream },
  pos: { borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  posRank: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.text, ...wide(120) },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 8, paddingHorizontal: 6 },
  cityHeat: { width: 40, height: 40, borderRadius: R.sq, alignItems: 'center', justifyContent: 'center' },
  cityHeatN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, ...wide(125) },
  cityName: { fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) },
  cityMeta: { fontFamily: F.body, fontSize: FS.btn, color: C.dim, marginTop: 2 },
  cityGod: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text, ...wide(120) },
  cityBar: { position: 'absolute', left: 0, right: 0, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, paddingLeft: 18, paddingRight: 4, backgroundColor: C.panel, maxWidth: 640, width: '100%', alignSelf: 'center' },
  // outlineStyle : sur le web, pas de cadre carré dans la barre arrondie (c'est la bordure qui passe en rouge)
  searchInput: { flex: 1, minHeight: 44, fontFamily: F.body, fontSize: FS.md, color: C.text, outlineStyle: 'none' } as object,
  searchLabel: { fontFamily: F.body, fontSize: FS.btn, color: C.dim },
  searchValue: { flex: 1, fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) },
  clear: { width: 40, height: 40, borderRadius: R.round, alignItems: 'center', justifyContent: 'center', backgroundColor: C.dark },
  clearText: { color: C.cream, fontSize: FS.lg, lineHeight: 24, fontWeight: '700' },
  suggest: { marginBottom: 8, backgroundColor: C.panel, borderRadius: R.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden', maxWidth: 640, width: '100%', alignSelf: 'center' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  suggestCity: { fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) },
  suggestEmpty: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, padding: 16 },
});
