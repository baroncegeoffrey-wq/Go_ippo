import { router } from 'expo-router';
// Onglet Membres (retour Max 01/12) : « la liste des membres, en tant que membre, ça ne me sert à rien ».
// En haut, les stats du club et son rang ; puis le classement interne sur 30 jours avec la dernière activité.
// Le classement interne vient de la fonction club_member_stats (fichier supabase/a-appliquer/) :
// tant qu'elle n'est pas appliquée dans la base, ce bloc ne s'affiche pas (rien ne casse).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { km } from '../lib/format';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { RunnerLink } from './SocialSettings';
import { ScrollList } from './ui';

type Line = { id: string; city: string | null; members_count: number; km_30d: number; wins: number; missions: number; is_mine: boolean; my_city: string | null };
type MemberStat = { user_id: string; pseudo: string; role: 'gourou' | 'disciple'; km30_m: number; runs30: number; last_run_at: string | null };

const tz = 'Europe/Paris';
export function sinceLabel(iso: string | null) {
  if (!iso) return 'pas encore de run';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return "a couru aujourd'hui";
  if (d === 1) return 'a couru hier';
  if (d < 7) return `a couru il y a ${d} jours`;
  return `dernier run le ${new Date(iso).toLocaleDateString('fr-FR', { timeZone: tz, day: 'numeric', month: 'short' })}`;
}

/** Rang avec ex aequo, comme SecteRanking */
function rankOf(list: Line[], id: string) {
  const me = list.find((l) => l.id === id);
  return me ? list.filter((l) => l.km_30d > me.km_30d).length + 1 : null;
}

/** Rond avec l'initiale : donne un visage aux listes */
export function Avatar({ pseudo, color = C.panel, ink = C.text, userId }: { pseudo: string; color?: string; ink?: string; userId?: string }) {
  const circle = (
    <View style={[s.av, { backgroundColor: color }]}>
      <Text style={[s.avT, { color: ink }]}>{(pseudo.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
  // la pastille d'un coureur ouvre son profil (retour Geoffrey 01/12)
  if (!userId) return circle;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Profil de ${pseudo}`} hitSlop={6}
      onPress={() => router.push(`/profil/${userId}`)} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {circle}
    </Pressable>
  );
}

const ord = (n: number) => `${n}${n === 1 ? 'er' : 'e'}`;

/** Les chiffres du club, mis en page comme la page profil (retour Geoffrey 01/12) */
export function ClubStatsHeader({ secteId, members, city: chosenCity }: { secteId: string; members: number; city?: string | null }) {
  const ranking = useLoad(() => rpc<Line[]>('secte_ranking'));
  const totals = useLoad(() => rpc<{ secte_id: string; total_m: number }[]>('club_alltime_km'));
  const all = ranking.data ?? [];
  const mine = all.find((l) => l.id === secteId);
  const total = totals.data?.find((t) => t.secte_id === secteId)?.total_m ?? null;
  // la ville choisie par le capitaine, sinon celle devinée depuis les runs
  const city = chosenCity ?? mine?.city ?? null;
  const rCity = city ? rankOf(all.filter((l) => l.id === secteId || l.city === city), secteId) : null;
  const rFrance = rankOf(all, secteId);
  const losses = mine ? Math.max(0, mine.missions - mine.wins) : 0;
  return (
    <View style={{ marginBottom: 26 }}>
      <View style={s.totals} accessibilityLabel="Les chiffres du club">
        <View style={s.total}><Text style={s.totalN}>{mine ? mine.km_30d.toLocaleString('fr-FR') : '…'}</Text><Text style={s.totalL}>km en 30 jours</Text></View>
        <View style={[s.total, s.sep]}><Text style={[s.totalN, { color: C.accent }]}>{total != null ? Math.round(total / 1000).toLocaleString('fr-FR') : '…'}</Text><Text style={s.totalL}>km au total</Text></View>
        <View style={[s.total, s.rowTop]}><Text style={s.totalN}>{members}</Text><Text style={s.totalL}>{members > 1 ? 'membres' : 'membre'}</Text></View>
        <View style={[s.total, s.sep, s.rowTop]}>
          <Text style={s.totalN}>{rCity ? ord(rCity) : rFrance ? ord(rFrance) : '…'}</Text>
          <Text style={s.totalL}>{rCity && city ? `club de ${city}` : 'club en France'}{rCity && rFrance ? `, ${ord(rFrance)} en France` : ''}</Text>
        </View>
      </View>
      <View style={s.palm}>
        <View style={s.palmCell}><Text style={s.palmN}>{mine ? mine.missions : '…'}</Text><Text style={s.palmL}>défi{mine && mine.missions > 1 ? 's' : ''} joué{mine && mine.missions > 1 ? 's' : ''}{mine && losses ? `, ${losses} perdu${losses > 1 ? 's' : ''}` : ''}</Text></View>
        <View style={[s.palmCell, { backgroundColor: C.accent }]}><Text style={s.palmN}>{mine ? mine.wins : '…'}</Text><Text style={s.palmL}>victoire{mine && mine.wins > 1 ? 's' : ''}</Text></View>
      </View>
    </View>
  );
}

export const ordinal = ord;

export function MemberBoard({ me }: { me?: string }) {
  const { data, error } = useLoad(() => rpc<MemberStat[]>('club_member_stats'));
  if (error || !data || data.length === 0) return null; // fonction pas encore appliquée : on n'affiche rien
  const list = [...data].sort((a, b) => b.km30_m - a.km30_m || a.pseudo.localeCompare(b.pseudo, 'fr'));
  const ranks = new Map(list.map((m) => [m.user_id, list.filter((x) => x.km30_m > m.km30_m).length + 1]));
  const mine = list.find((m) => m.user_id === me);
  return (
    <View style={{ marginBottom: 26 }}>
      {mine ? <Text style={s.me}>Tu es {ord(ranks.get(mine.user_id)!)} sur {list.length}, avec {km(mine.km30_m)} km.</Text> : null}
      <ScrollList items={list} keyOf={(m) => m.user_id} rows={5} rowH={60}
        render={(m) => <BoardRow m={m} rank={ranks.get(m.user_id)!} me={m.user_id === me} />} />
    </View>
  );
}

function BoardRow({ m, rank, me }: { m: MemberStat; rank: number; me: boolean }) {
  const podium = rank <= 3;
  return (
    <View style={[s.row, me && s.rowMe]}>
      <Text style={[s.rk, !podium && { color: C.dim }]} numberOfLines={1}>{rank}</Text>
      <Avatar userId={m.user_id} pseudo={m.pseudo} color={me ? C.accent : podium ? C.dark : C.panel} ink={me || podium ? C.cream : C.text} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <RunnerLink id={m.user_id} pseudo={m.pseudo} style={s.name} />
          {me ? <Text style={s.tag}>toi</Text> : null}
          {m.role === 'gourou' ? <Text style={s.cap}>CAPITAINE</Text> : null}
        </View>
        <Text style={s.meta}>{sinceLabel(m.last_run_at)}</Text>
      </View>
      <Text style={s.km}>{km(m.km30_m)}<Text style={s.kmU}> km</Text></Text>
    </View>
  );
}

const s = StyleSheet.create({
  totals: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 2, borderTopColor: C.text, borderBottomWidth: 1, borderBottomColor: C.line },
  total: { width: '50%', paddingVertical: 14 },
  rowTop: { borderTopWidth: 1, borderTopColor: C.line },
  sep: { paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: C.line },
  totalN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, letterSpacing: -1, color: C.text, ...wide(120) },
  totalL: { fontFamily: F.body, fontWeight: '500', fontSize: FS.btn, color: C.dim, marginTop: 2 },
  palm: { flexDirection: 'row', gap: 10, marginTop: 16 },
  palmCell: { flex: 1, backgroundColor: C.dark, borderRadius: R.card, paddingVertical: 14, paddingHorizontal: 16 },
  palmN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, lineHeight: 42, letterSpacing: -1.5, color: C.white, ...wide(125) },
  palmL: { fontFamily: F.body, fontWeight: '700', fontSize: FS.btn, color: C.white, marginTop: 2 },
  me: { fontFamily: F.serif, fontSize: FS.md, color: C.accent, marginBottom: 10 },
  h: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  sub: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, marginTop: 4, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 8, paddingRight: 8 },
  rowMe: { backgroundColor: C.panel, marginHorizontal: -8, paddingLeft: 8, paddingRight: 16, borderRadius: R.sq, borderTopColor: 'transparent' },
  rk: { width: 30, textAlign: 'center', fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.accent },
  av: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avT: { fontFamily: F.display, fontWeight: '900', fontSize: FS.sm },
  name: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text },
  tag: { fontFamily: F.serif, fontSize: FS.md, color: C.accent },
  cap: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.khaki, letterSpacing: 0.4 },
  meta: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 2 },
  km: { fontFamily: F.display, fontWeight: '900', fontSize: FS.md, color: C.text },
  kmU: { fontFamily: F.body, fontWeight: '600', fontSize: FS.xs, color: C.dim },
});

/** mêmes lignes pour le classement des clubs */
export const rowStyles = s;
