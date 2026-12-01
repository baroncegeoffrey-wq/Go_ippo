// « Envie de courir ? » (01/12, idée de Geoffrey) : tu dis où et quand tu cours, les coureurs de ta ville
// le voient pendant 48 h et disent « je viens » d'un pouce. Sans club, sans inscription, sans chichi.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Avatar, rowStyles as rs } from './ClubStats';
import { Button, Chip, ErrorText, H2, Input, P, Row } from './ui';
import { useLoad } from '../lib/data';
import { km } from '../lib/format';
import { parisToIso } from '../lib/parisTime';
import { errMsg, rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';

type Invite = {
  id: string; user_id: string; pseudo: string; city: string; meeting_place: string; starts_at: string;
  distance_m: number | null; pace: 'tranquille' | 'modere' | 'soutenu'; note: string | null;
  joiners: number; joiner_names: string[]; i_join: boolean; mine: boolean;
};
const PACE = { tranquille: 'tranquille', modere: 'modéré', soutenu: 'soutenu' } as const;
const TZ = 'Europe/Paris';

const parisDay = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toLocaleDateString('en-CA', { timeZone: TZ });
function whenLabel(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-CA', { timeZone: TZ });
  const word = day === parisDay(0) ? "Aujourd'hui" : day === parisDay(1) ? 'Demain' : d.toLocaleDateString('fr-FR', { timeZone: TZ, weekday: 'long' });
  return `${word}, ${d.toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}`;
}

function Thumb({ on }: { on: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm2 11h8.3a2 2 0 0 0 2-1.7l1.2-7A2 2 0 0 0 18.5 10H14V5.5A2.5 2.5 0 0 0 11.5 3L9 10v11z"
        fill={on ? C.accent : 'none'} stroke={on ? C.accent : C.dim} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function RunInvites() {
  const { data, error, reload } = useLoad(() => rpc<Invite[]>('run_invites_near'));
  const city = useLoad(() => rpc<string | null>('my_run_city'));
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = data ?? [];

  async function toggle(i: Invite) {
    setErr(null);
    try { await rpc('toggle_run_invite', { p_invite: i.id }); reload(); } catch (e) { setErr(errMsg(e)); }
  }
  async function cancel(i: Invite) {
    setErr(null);
    try { await rpc('cancel_run_invite', { p_invite: i.id }); reload(); } catch (e) { setErr(errMsg(e)); }
  }

  return (
    <View style={{ marginBottom: 26 }}>
      <H2 style={{ marginTop: 0, marginBottom: 4 }}>Envie de courir ?</H2>
      <P dim style={{ marginBottom: 10 }}>
        Dis où et quand tu cours{city.data ? ` à ${city.data}` : ''}. Les coureurs du coin le voient pendant 48 h et viennent d'un pouce. Sans club, sans inscription.
      </P>
      {open ? <InviteForm onDone={() => { setOpen(false); reload(); }} onClose={() => setOpen(false)} />
        : <Button label="Je vais courir, qui vient ?" color={C.accent} style={{ alignSelf: 'flex-start', marginBottom: 10 }} onPress={() => setOpen(true)} />}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {err ? <ErrorText>{err}</ErrorText> : null}
      {data && list.length === 0 && !open ? <P dim>Personne pour l'instant dans ta ville. Lance la première envie !</P> : null}
      {list.map((i) => (
        <View key={i.id} style={[rs.row, i.mine && rs.rowMe]}>
          <Avatar userId={i.user_id} pseudo={i.pseudo} color={i.mine ? C.accent : C.dark} ink={C.cream} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={rs.name} numberOfLines={1}>{whenLabel(i.starts_at)}</Text>
            <Text style={s.place} numberOfLines={2}>{i.meeting_place}</Text>
            <Text style={rs.meta} numberOfLines={2}>
              {i.mine ? 'Ton envie' : i.pseudo}{i.distance_m ? `, ${km(i.distance_m, 0)} km` : ''}, {PACE[i.pace]}{i.note ? `. « ${i.note} »` : ''}
            </Text>
            <Text style={rs.meta} numberOfLines={1}>
              {i.joiners > 1 ? `${i.joiners} y vont : ${i.joiner_names.join(', ')}${i.joiners > i.joiner_names.length ? '…' : ''}` : 'Personne d\'autre pour l\'instant'}
            </Text>
            {i.mine ? <Text accessibilityRole="button" onPress={() => cancel(i)} style={s.cancel}>Annuler mon envie</Text> : null}
          </View>
          {!i.mine ? (
            <Pressable accessibilityRole="button" accessibilityLabel={i.i_join ? 'Je ne viens plus' : 'Je viens'} hitSlop={8} onPress={() => toggle(i)}
              style={({ pressed }) => [s.thumb, pressed && { opacity: 0.5, transform: [{ scale: 0.9 }] }]}>
              <Thumb on={i.i_join} />
              <Text style={[s.thumbN, { color: i.i_join ? C.accent : C.dim }]}>{i.i_join ? 'Je viens' : 'Je viens ?'}</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function InviteForm({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [day, setDay] = useState<0 | 1>(0);
  const [hm, setHm] = useState('18:30');
  const [place, setPlace] = useState('');
  const [dist, setDist] = useState<number | null>(null);
  const [pace, setPace] = useState<'tranquille' | 'modere' | 'soutenu'>('tranquille');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  async function send() {
    setErr(null);
    if (!/^([01]?\d|2[0-3])[:h]([0-5]\d)$/.test(hm.trim())) return setErr("L'heure s'écrit comme 18:30");
    if (place.trim().length < 3) return setErr('Indique un lieu public : un parc, une station, une entrée');
    const [h, m] = hm.trim().split(/[:h]/);
    try {
      await rpc('create_run_invite', { p_place: place.trim(), p_starts_at: parisToIso(parisDay(day), `${h.padStart(2, '0')}:${m}`), p_distance_m: dist, p_pace: pace, p_note: note.trim() || null });
      onDone();
    } catch (e) { setErr(errMsg(e)); }
  }
  return (
    <View style={s.form}>
      <Row style={{ marginBottom: 10 }}>
        <Chip label="Aujourd'hui" active={day === 0} onPress={() => setDay(0)} />
        <Chip label="Demain" active={day === 1} onPress={() => setDay(1)} />
      </Row>
      <Input label="À quelle heure" value={hm} onChangeText={setHm} placeholder="18:30" />
      <Input label="Où (un lieu public)" value={place} onChangeText={setPlace} placeholder="Ex : Parc Montsouris, entrée Jourdan" />
      <P dim style={{ marginBottom: 6 }}>Distance (facultatif)</P>
      <Row style={{ marginBottom: 10 }}>
        {[5000, 8000, 10000].map((d) => <Chip key={d} label={`${d / 1000} km`} active={dist === d} onPress={() => setDist(dist === d ? null : d)} />)}
      </Row>
      <Row style={{ marginBottom: 10 }}>
        {(['tranquille', 'modere', 'soutenu'] as const).map((p) => <Chip key={p} label={PACE[p]} active={pace === p} onPress={() => setPace(p)} />)}
      </Row>
      <Input label="Un mot (facultatif)" value={note} onChangeText={setNote} maxLength={140} placeholder="Ex : on papote, café après" />
      {err ? <ErrorText>{err}</ErrorText> : null}
      <Row style={{ gap: 10 }}>
        <Button label="Publier" color={C.accent} onPress={send} />
        <Button label="Annuler" variant="ghost" onPress={onClose} />
      </Row>
      <P dim style={{ marginTop: 8 }}>Visible par les coureurs de ta ville jusqu'au départ. Jamais d'adresse perso, ni de numéro.</P>
    </View>
  );
}

const s = StyleSheet.create({
  place: { fontFamily: F.body, fontWeight: '600', fontSize: FS.sm, color: C.text, marginTop: 1 },
  cancel: { fontFamily: F.body, fontWeight: '700', fontSize: FS.xs, color: C.danger, marginTop: 3 },
  thumb: { minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  thumbN: { fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, ...wide(105) },
  form: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, marginBottom: 12 },
});
