// Classement des équipes façon piste d'athlé : une bande rouge, un couloir par équipe,
// un petit coureur (point) qui avance proportionnellement aux km.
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
        const pos = Math.max(4, (t.total_m / max) * 80);
        return (
          <View key={t.team_id} style={[s.lane, mine && { backgroundColor: C.text }]}>
            {/* bande de couleur de l'équipe : on reconnaît les équipes même sans lire */}
            <View style={[s.band, { backgroundColor: laneColor(t.team_color) }]} />
            <Text style={s.n}>{i + 1}</Text>
            <Text style={s.team} numberOfLines={1}>{t.team_name.toUpperCase()}</Text>
            {mine ? <Text style={s.me}>TOI</Text> : null}
            <Text style={s.km}>{km(t.total_m)} km</Text>
            <View style={[s.runner, { width: `${pos}%` }]} pointerEvents="none">
              {/* @ts-expect-error dataSet existe sur le web */}
              <View dataSet={{ kk: 'fill' }} style={{ height: 12 }}>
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
  me: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.text, backgroundColor: C.cream, paddingHorizontal: 6, paddingVertical: 2, ...wide(115) },
  lane: { position: 'relative', height: 64, borderTopWidth: 2, borderBottomWidth: 2, borderColor: C.cream, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 24, paddingRight: 20 },
  n: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, color: C.cream, width: 30, ...wide(125) },
  team: { flex: 1, fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.cream, ...wide(120) },
  km: { fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.cream },
  runner: { position: 'absolute', left: 0, bottom: -7, height: 12 },
  trail: { position: 'absolute', left: 0, right: 6, top: 4, height: 4 },
  dot: { position: 'absolute', right: 0, top: 0, width: 12, height: 12, borderRadius: R.card, borderWidth: 2, borderColor: C.cream },
});
