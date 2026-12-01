// Notifications dans l'appli (retour Max 01/12 : « le Bravo n'apparaît nulle part », pas de pastilles).
// Pas de table de notifications : on regarde ce qui attend une action, avec les fonctions qui existent déjà.
// Pas de notification push pour l'instant (elles viendront avec l'appli mobile).
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/data';
import { rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import type { Outing } from './Outings';
import { Icon } from './ui';

type Item = { key: string; text: string; go: string; action: boolean };

export function Notifs() {
  const { session } = useAuth();
  const me = session?.user.id;
  const [open, setOpen] = useState(false);
  const { data } = useLoad(async () => {
    const safe = async <T,>(fn: string): Promise<T | null> => { try { return await rpc<T>(fn); } catch { return null; } };
    const [inbox, outings, club, feed] = await Promise.all([
      safe<{ title: string; kind: string; challenge_id: string | null; unread: number }[]>('my_inbox'),
      safe<Outing[]>('my_club_outings'),
      safe<{ my_role: string; join_requests: unknown[] | null; duels: { direction: string; status: string }[] } | null>('my_secte'),
      safe<{ user_id: string; cheers: number }[]>('club_recent_runs'),
    ]);
    const items: Item[] = [];
    (inbox ?? []).filter((c) => c.unread > 0).forEach((c) => items.push({
      key: `m-${c.title}`, action: true, text: `${c.unread} message${c.unread > 1 ? 's' : ''} non lu${c.unread > 1 ? 's' : ''} : ${c.title}`,
      go: c.kind === 'club' ? '/secte?onglet=chat' : `/course/${c.challenge_id}`,
    }));
    (outings ?? []).filter((o) => o.upcoming && o.status === 'prevue' && !o.my_answer).forEach((o) => items.push({
      key: `o-${o.id}`, action: true, text: `Nouvelle sortie : ${o.title}. Tu viens ?`, go: '/secte?onglet=actu',
    }));
    const req = club?.my_role === 'gourou' ? (club.join_requests ?? []).length : 0;
    if (req) items.push({ key: 'req', action: true, text: `${req} demande${req > 1 ? 's' : ''} pour entrer dans ton club`, go: '/secte?onglet=membres' });
    const duels = club?.my_role === 'gourou' ? club.duels.filter((d) => d.direction === 'recu' && d.status === 'propose').length : 0;
    if (duels) items.push({ key: 'duel', action: true, text: `Un club vous propose un défi`, go: '/secte?onglet=courses' });
    const bravos = (feed ?? []).filter((r) => r.user_id === me).reduce((a, r) => a + r.cheers, 0);
    if (bravos) items.push({ key: 'bravo', action: false, text: `${bravos} bravo${bravos > 1 ? 's' : ''} sur tes runs de ces 14 jours`, go: '/secte?onglet=membres' });
    return items;
  }, [me]);
  const items = data ?? [];
  const count = items.filter((i) => i.action).length;

  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={count ? `Notifications, ${count} à voir` : 'Notifications'} onPress={() => setOpen(!open)} style={s.bell}>
        <Icon name="bell" />
        {count ? <View style={s.dot}><Text style={s.dotText}>{count > 9 ? '9+' : count}</Text></View> : null}
      </Pressable>
      {open ? (
        <View style={s.panel}>
          {items.length === 0 ? <Text style={s.empty}>Rien de neuf. Va courir !</Text> : null}
          {items.map((i) => (
            <Pressable key={i.key} accessibilityRole="button" onPress={() => { setOpen(false); router.push(i.go as never); }} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
              {i.action ? <View style={s.mini} /> : null}
              <Text style={s.text}>{i.text}</Text>
              <Icon name="chevron-right" size={16} color={C.dim} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  bell: { width: 44, height: 44, borderRadius: R.round, borderWidth: 1.5, borderColor: C.text, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: R.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dotText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, color: C.cream, ...wide(110) },
  panel: { position: 'absolute', top: 52, right: 0, width: 300, maxWidth: 320, backgroundColor: C.panel, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 8, zIndex: 50, elevation: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  mini: { width: 8, height: 8, borderRadius: R.sq, backgroundColor: C.accent },
  text: { flex: 1, fontFamily: F.body, fontSize: FS.sm, color: C.text },
  empty: { fontFamily: F.serif, fontSize: FS.md, color: C.dim, padding: 10 },
});
