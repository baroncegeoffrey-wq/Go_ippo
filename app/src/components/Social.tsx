// Go Ippo, 30/11 soir : ce qui fait revenir sans comparer.
// - Inbox : tous mes chats (club, équipe, général) avec les non-lus (avis testeur « où finissent les messages ? »)
// - ClubFeed : les derniers runs du club et un « Bravo » (jamais l'allure, jamais de commentaire)
// - Streak : semaines d'affilée avec au moins un run
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { km } from '../lib/format';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { Avatar, rowStyles as rs } from './ClubStats';
import { Icon, P, ScrollList } from './ui';
import Svg, { Path } from 'react-native-svg';

type InboxItem = { id: string; kind: 'club' | 'equipe' | 'general'; title: string; challenge_id: string | null; last_text: string | null; last_pseudo: string | null; last_at: string | null; unread: number };
const KIND: Record<InboxItem['kind'], string> = { club: 'Club', equipe: 'Équipe', general: 'Course' };
const tz = 'Europe/Paris';
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)} min`;
  if (m < 1440) return `${Math.round(m / 60)} h`;
  return new Date(iso).toLocaleDateString('fr-FR', { timeZone: tz, day: 'numeric', month: 'short' });
};

export function Inbox() {
  const { data } = useLoad(() => rpc<InboxItem[]>('my_inbox'));
  if (!data || data.length === 0) return null;
  const unread = data.reduce((a, b) => a + b.unread, 0);
  return (
    <View style={{ marginTop: 28 }}>
      <Text style={s.h}>Mes messages{unread ? <Text style={{ color: C.accent }}> {unread}</Text> : null}</Text>
      <Text style={s.sub}>{unread ? `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}.` : 'Tout est lu.'}</Text>
      {data.map((c) => (
        <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.title}${c.unread ? `, ${c.unread} non lus` : ''}`}
          onPress={() => router.push((c.kind === 'club' ? '/secte?onglet=chat' : `/course/${c.challenge_id}`) as never)}
          style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.tag}>{KIND[c.kind]}</Text>
            <Text style={[s.title, c.unread > 0 && { fontWeight: '800' }]} numberOfLines={1}>{c.title}</Text>
            <Text style={s.last} numberOfLines={1}>{c.last_text ? `${c.last_pseudo ? `${c.last_pseudo} : ` : ''}${c.last_text}` : 'Pas encore de message. Lance la discussion !'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            {c.last_at ? <Text style={s.time}>{ago(c.last_at)}</Text> : null}
            {c.unread > 0 ? <View style={s.badge}><Text style={s.badgeText}>{c.unread > 99 ? '99+' : c.unread}</Text></View> : <Icon name="chevron-right" size={18} color={C.dim} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

type FeedRun = { id: string; user_id: string; pseudo: string; started_at: string; distance_m: number; district: string | null; city: string | null; cheers: number; i_cheered: boolean };

export function ClubFeed({ me }: { me?: string }) {
  const { data, reload } = useLoad(() => rpc<FeedRun[]>('club_recent_runs'));
  const [busy, setBusy] = useState<string | null>(null);
  if (!data) return null;
  return (
    <View style={{ marginBottom: 26 }}>
      <Text style={s.h}>Ça court dans le club</Text>
      <Text style={s.sub}>Les runs des 14 derniers jours. Un pouce pour dire bravo.</Text>
      {data.length === 0 ? <P dim>Personne n'a couru ces 14 derniers jours. Montre l'exemple !</P> : null}
      {/* mêmes lignes que les membres et le classement (retour Geoffrey 01/12 : tout harmoniser) */}
      <ScrollList items={data} keyOf={(r) => r.id} rows={5} rowH={60} render={(r) => (
        <View style={rs.row}>
          <Avatar userId={r.user_id} pseudo={r.pseudo} color={r.user_id === me ? C.accent : C.panel} ink={r.user_id === me ? C.cream : C.text} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={rs.name} numberOfLines={1}>{r.pseudo}<Text style={s.ran}>  {km(r.distance_m)} km</Text></Text>
            <Text style={rs.meta} numberOfLines={1}>{new Date(r.started_at).toLocaleDateString('fr-FR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'short' })}{r.district || r.city ? `, ${r.district ?? r.city}` : ''}</Text>
          </View>
          {r.user_id === me ? (
            r.cheers ? (
              <View style={s.cheer} accessibilityLabel={`${r.cheers} bravo${r.cheers > 1 ? 's' : ''}`}>
                <Thumb on size={24} /><Text style={[s.cheerN, { color: C.dim }]}>{r.cheers}</Text>
              </View>
            ) : null
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={r.i_cheered ? 'Retirer mon bravo' : `Dire bravo à ${r.pseudo}`} disabled={busy === r.id}
              onPress={async () => { setBusy(r.id); try { await rpc('toggle_cheer', { p_run: r.id }); reload(); } finally { setBusy(null); } }}
              hitSlop={8} style={({ pressed }) => [s.cheer, pressed && { opacity: 0.5, transform: [{ scale: 0.9 }] }]}>
              <Thumb on={r.i_cheered} size={24} />
              <Text style={[s.cheerN, { color: r.i_cheered ? C.accent : C.dim }]}>{r.cheers || ''}</Text>
            </Pressable>
          )}
        </View>
      )} />
    </View>
  );
}

export function Streak() {
  const { data } = useLoad(() => rpc<{ weeks: number; this_week: boolean }>('my_streak'));
  if (!data) return null;
  const w = data.weeks;
  const text = w === 0
    ? 'Ta série commence avec ton prochain run.'
    : data.this_week
      ? `${w} semaine${w > 1 ? 's' : ''} d'affilée avec au moins un run. Continue comme ça !`
      : `${w} semaine${w > 1 ? 's' : ''} d'affilée. Un run avant dimanche soir et la série continue.`;
  return (
    <View style={s.streak}>
      <Text style={s.streakN}>{w}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.streakT}>{w > 1 ? 'SEMAINES DE SUITE' : 'SEMAINE DE SUITE'}</Text>
        <Text style={s.last}>{text}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ran: { fontFamily: F.display, fontWeight: '900', color: C.accent },
  h: { fontFamily: F.display, fontWeight: '800', fontSize: FS.lg, letterSpacing: -0.4, color: C.text, ...wide(125) },
  sub: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, marginTop: 4, marginBottom: 10 },
  kicker: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.dim, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingRight: 6, borderTopWidth: 1, borderTopColor: C.line, minHeight: 68 },
  tag: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.accent, textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { fontFamily: F.body, fontWeight: '600', fontSize: FS.md, color: C.text },
  last: { fontFamily: F.body, fontSize: FS.sm, color: C.dim, marginTop: 2 },
  time: { fontFamily: F.body, fontSize: FS.xs, color: C.dim },
  badge: { minWidth: 22, height: 22, borderRadius: R.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.cream },
  // bravo façon Strava : un pouce et le nombre, pas de gros bouton (retour Geoffrey 01/12)
  cheer: { minHeight: 44, minWidth: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  cheerN: { fontFamily: F.body, fontWeight: '800', fontSize: FS.md, minWidth: 14 },
  effort: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, marginTop: 14, gap: 4 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18, padding: 14, borderRadius: R.card, backgroundColor: C.panel },
  streakN: { fontFamily: F.display, fontWeight: '900', fontSize: FS.xxl, color: C.accent, minWidth: 34, textAlign: 'center', ...wide(125) },
  streakT: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.text, letterSpacing: 0.4, ...wide(115) },
});

type Effort = { user_id: string; pseudo: string; team_id: string; race_m: number; usual_m_per_day: number; ratio: number | null };

/** L'effort de la semaine (test du 30/11 : « peur d'être le boulet ») : on met en avant celui qui court plus que
 *  d'habitude, pas celui qui court le plus. Et les nouveaux qui ont fait leurs premiers km. */
export function EffortOfWeek({ challengeId }: { challengeId: string }) {
  const { data } = useLoad(() => rpc<Effort[]>('challenge_efforts', { p_challenge: challengeId }), [challengeId]);
  if (!data) return null;
  const best = data.filter((e) => e.ratio !== null && e.ratio >= 1.1 && e.race_m > 0).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0];
  const firsts = data.filter((e) => e.ratio === null && e.race_m > 0).map((e) => e.pseudo);
  if (!best && firsts.length === 0) return null;
  return (
    <View style={s.effort}>
      <Text style={s.tag}>L'effort de la semaine</Text>
      {best ? (
        <Text style={s.title}>
          <Text style={{ fontWeight: '800' }}>{best.pseudo}</Text> court {(best.ratio ?? 0) >= 3 ? 'plus de 3 fois plus' : `${(Math.round((best.ratio ?? 0) * 10) / 10).toLocaleString('fr-FR')} fois plus`} que d'habitude. Bravo !
        </Text>
      ) : null}
      {firsts.length ? <Text style={[s.last, { marginTop: 6 }]}>Premiers km sur Go Ippo : {firsts.join(', ')}. Bienvenue !</Text> : null}
      <Text style={[s.last, { marginTop: 6 }]}>Ici, on regarde l'effort de chacun par rapport à ses habitudes, pas qui court le plus.</Text>
    </View>
  );
}

/** Pouce levé : contour quand on n'a pas encore dit bravo, plein (couleur du club) quand c'est fait */
function Thumb({ on, size }: { on?: boolean; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm2 11h8.3a2 2 0 0 0 2-1.7l1.2-7A2 2 0 0 0 18.5 10H14V5.5A2.5 2.5 0 0 0 11.5 3L9 10v11z"
        fill={on ? C.accent : 'none'} stroke={on ? C.accent : C.dim} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

