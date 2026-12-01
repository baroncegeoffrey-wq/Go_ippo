// Classement des équipes façon piste d'athlé : une bande rouge, un couloir par équipe.
// Comme sur une vraie piste : le numéro de couloir peint au sol avant la ligne de départ, tourné pour être lu
// par le coureur qui part (vers la droite), puis la trace de l'équipe, épaisse, qui avance avec ses km
// (retour du test du 30/11 : la barre était trop discrète).
import { StyleSheet, Text, View } from 'react-native';
import { km } from '../lib/format';
import { C, F, FS, R, wide } from '../lib/theme';
import { universe } from '../lib/universes';

export type TeamScore = {
  challenge_id: string;
  team_id: string;
  team_name: string;
  team_color: string;
  total_m: number;
  secte_id?: string | null;
  rank: number;
};

/** Couleur d'équipe sur la piste : une équipe déjà rouge tartan passe en crème pour rester visible */
const laneColor = (c: string) => { const d = universe(c).deep; return d === C.accent ? C.cream : d; };

/** Les couloirs. `compact` et `dark` gardés pour compatibilité (même rendu partout). */
export function Scoreboard({ teams, myTeamId }: { teams: TeamScore[]; myTeamId?: string | null; compact?: boolean; dark?: boolean }) {
  const max = Math.max(1, ...teams.map((t) => t.total_m));
  const sorted = [...teams].sort((a, b) => a.rank - b.rank);
  const label = sorted.map((t) => `${t.team_name} ${km(t.total_m)} km`).join(', ');
  return (
    <View style={s.track} accessibilityLabel={label}>
      {sorted.map((t, i) => {
        const mine = t.team_id === myTeamId;
        // le leader va jusqu'à 80 % du couloir, les autres en proportion
        const pos = Math.max(3, (t.total_m / max) * 78);
        return (
          <View key={t.team_id} style={[s.lane, mine && { backgroundColor: C.dark }]}>
            {/* bande de couleur de l'équipe : on reconnaît les équipes même sans lire */}
            <View style={[s.band, { backgroundColor: laneColor(t.team_color) }]} />
            {/* numéro peint au sol, dans le sens de la course, puis la ligne de départ */}
            <View style={s.paint}><Text style={s.n}>{i + 1}</Text></View>
            <View style={s.start} />
            <Text style={s.team} numberOfLines={1}>{t.team_name.toUpperCase()}</Text>
            {mine ? <Text style={s.me}>TOI</Text> : null}
            <Text style={s.km}>{km(t.total_m)} km</Text>
            <View style={[s.runner, { width: `${pos}%` }]} pointerEvents="none">
              {/* @ts-expect-error dataSet existe sur le web */}
              <View dataSet={{ kk: 'fill' }} style={{ height: 18 }}>
                <View style={[s.trail, { backgroundColor: laneColor(t.team_color) }]} />
                <View style={[s.dot, { backgroundColor: laneColor(t.team_color) }]} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: { backgroundColor: C.accent, paddingVertical: 2, gap: 2 },
  band: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 10 },
  me: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.ink, backgroundColor: C.cream, paddingHorizontal: 6, paddingVertical: 2, ...wide(115) },
  lane: { position: 'relative', height: 72, borderTopWidth: 2, borderBottomWidth: 2, borderColor: C.cream, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 18, paddingRight: 20, paddingBottom: 10 },
  paint: { width: 34, height: 52, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '90deg' }] },
  n: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, color: C.cream, opacity: 0.9, ...wide(125) },
  start: { position: 'absolute', left: 58, top: 0, bottom: 0, width: 3, backgroundColor: C.cream, opacity: 0.85 },
  team: { flex: 1, fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.cream, ...wide(120) },
  km: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.cream },
  runner: { position: 'absolute', left: 58, right: 0, bottom: 4, height: 18 },
  trail: { position: 'absolute', left: 0, right: 9, top: 5, height: 8, borderRadius: R.pill },
  dot: { position: 'absolute', right: 0, top: 0, width: 18, height: 18, borderRadius: R.pill, borderWidth: 3, borderColor: C.cream },
});

/** Où en est la course, en clair : le temps écoulé (barre qui se remplit) et ta place, avec l'écart */
export function RaceProgress({ startsAt, endsAt, teams, myTeamId }: { startsAt: string; endsAt: string; teams: TeamScore[]; myTeamId?: string | null }) {
  const t0 = new Date(startsAt).getTime(); const t1 = new Date(endsAt).getTime(); const now = Date.now();
  const total = Math.max(1, Math.round((t1 - t0) / 86400000));
  const day = Math.min(total, Math.max(1, Math.ceil((now - t0) / 86400000)));
  const pct = Math.min(100, Math.max(0, ((now - t0) / (t1 - t0)) * 100));
  const sorted = [...teams].sort((a, b) => a.rank - b.rank);
  const i = sorted.findIndex((t) => t.team_id === myTeamId);
  let line: string;
  if (sorted.length < 2 || sorted[0].total_m === 0) line = 'Personne n\'a encore couru. Le premier km donne le ton.';
  else if (i === 0) line = `Ton équipe est 1re, avec ${km(sorted[0].total_m - sorted[1].total_m)} km d'avance.`;
  else if (i > 0) line = `Ton équipe est ${i + 1}e sur ${sorted.length}, à ${km(sorted[i - 1].total_m - sorted[i].total_m)} km de l'équipe devant.`;
  else line = `${sorted[0].team_name} mène de ${km(sorted[0].total_m - sorted[1].total_m)} km.`;
  return (
    <View style={{ gap: 8, marginBottom: 12 }} accessibilityLabel={`Jour ${day} sur ${total}. ${line}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={p.day}>JOUR {day} SUR {total}</Text>
        <Text style={p.day}>{Math.round(pct)} % DU TEMPS</Text>
      </View>
      <View style={p.bar}><View style={[p.fill, { width: `${pct}%` }]} /></View>
      <Text style={p.line}>{line}</Text>
    </View>
  );
}

const p = StyleSheet.create({
  day: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.dim, letterSpacing: 0.4, ...wide(115) },
  bar: { height: 8, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: R.pill, backgroundColor: C.text },
  line: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text, lineHeight: 23 },
});
