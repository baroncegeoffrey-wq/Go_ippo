// Onglet Membres (retour Max 01/12) : « la liste des membres, en tant que membre, ça ne me sert à rien ».
// En haut, les stats du club et son rang ; puis le classement interne sur 30 jours avec la dernière activité.
// Le classement interne vient de la fonction club_member_stats (fichier supabase/a-appliquer/) :
// tant qu'elle n'est pas appliquée dans la base, ce bloc ne s'affiche pas (rien ne casse).
import { StyleSheet, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { km } from '../lib/format';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { RunnerLink } from './SocialSettings';
import { Mono } from './ui';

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

export function ClubStatsHeader({ secteId, members, city: chosenCity }: { secteId: string; members: number; city?: string | null }) {
  const ranking = useLoad(() => rpc<Line[]>('secte_ranking'));
  const totals = useLoad(() => rpc<{ secte_id: string; total_m: number }[]>('club_totals'));
  const all = ranking.data ?? [];
  const mine = all.find((l) => l.id === secteId);
  const total = totals.data?.find((t) => t.secte_id === secteId)?.total_m ?? null;
  // la ville choisie par le capitaine, sinon celle devinée depuis les runs
  const city = chosenCity ?? mine?.city ?? null;
  const rCity = city ? rankOf(all.filter((l) => l.id === secteId || l.city === city), secteId) : null;
  const rFrance = rankOf(all, secteId);
  const losses = mine ? Math.max(0, mine.missions - mine.wins) : 0;
  const cells: [string, string][] = [
    [mine ? String(mine.km_30d) : '…', 'km en 30 jours'],
    [total != null ? String(Math.round(total / 1000)) : '…', 'km depuis la création'],
    [String(members), members > 1 ? 'membres' : 'membre'],
    [mine ? `${mine.wins}/${losses}` : '…', 'défis gagnés / perdus'],
  ];
  return (
    <View style={{ marginBottom: 22 }}>
      <View style={s.grid}>
        {cells.map(([n, l]) => (
          <View key={l} style={s.cell}>
            <Text style={s.n}>{n}</Text>
            <Text style={s.l}>{l}</Text>
          </View>
        ))}
      </View>
      {rFrance ? (
        <Text style={s.rank}>
          {rCity && city ? `${rCity}${rCity === 1 ? 'er' : 'e'} club de ${city}, ` : ''}{rFrance}{rFrance === 1 ? 'er' : 'e'} en France sur les km des 30 derniers jours.
        </Text>
      ) : null}
    </View>
  );
}

export function MemberBoard({ me }: { me?: string }) {
  const { data, error } = useLoad(() => rpc<MemberStat[]>('club_member_stats'));
  if (error || !data || data.length === 0) return null; // fonction pas encore appliquée : on n'affiche rien
  const list = [...data].sort((a, b) => b.km30_m - a.km30_m || a.pseudo.localeCompare(b.pseudo, 'fr'));
  const ranks = list.map((m) => list.filter((x) => x.km30_m > m.km30_m).length + 1);
  const myIdx = list.findIndex((m) => m.user_id === me);
  const top = list.slice(0, 10);
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={s.kicker}>Classement du club, 30 derniers jours</Text>
      {top.map((m, i) => <BoardRow key={m.user_id} m={m} rank={ranks[i]} me={m.user_id === me} />)}
      {myIdx >= 10 ? (
        <>
          <Mono style={{ marginVertical: 6 }}>…</Mono>
          <BoardRow m={list[myIdx]} rank={ranks[myIdx]} me />
        </>
      ) : null}
      <Mono style={{ marginTop: 8, fontWeight: '500' }}>Les km comptent, l'allure non. Classement pour le fun.</Mono>
    </View>
  );
}

function BoardRow({ m, rank, me }: { m: MemberStat; rank: number; me: boolean }) {
  return (
    <View style={[s.row, me && s.rowMe]}>
      <Text style={s.rk} numberOfLines={1}>{rank}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <RunnerLink id={m.user_id} pseudo={m.pseudo} style={s.name} />
          {me ? <Text style={s.tag}>toi</Text> : null}
          {m.role === 'gourou' ? <Text style={s.cap}>CAPITAINE</Text> : null}
        </View>
        <Text style={s.meta}>{sinceLabel(m.last_run_at)}</Text>
      </View>
      <Text style={s.km}>{km(m.km30_m)} km</Text>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexGrow: 1, flexBasis: '45%', backgroundColor: C.dark, borderRadius: R.card, paddingVertical: 14, paddingHorizontal: 16 },
  n: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xl, color: C.cream, ...wide(125) },
  l: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs, color: C.dimOnDark, marginTop: 2 },
  rank: { fontFamily: F.serif, fontSize: FS.md, color: C.accent, marginTop: 10 },
  kicker: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.dim, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 6 },
  rowMe: { backgroundColor: C.panel, paddingHorizontal: 8, borderRadius: R.sq },
  rk: { width: 44, fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.accent, ...wide(110) },
  name: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text },
  tag: { fontFamily: F.serif, fontSize: FS.md, color: C.accent },
  cap: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.khaki },
  meta: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 2 },
  km: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text },
});
