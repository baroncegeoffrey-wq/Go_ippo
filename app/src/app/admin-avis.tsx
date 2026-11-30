// Admin : les avis des testeurs (table feedback). Avant, il fallait aller dans Supabase > Table Editor.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RunnerLink } from '../components/SocialSettings';
import { BackButton, Badge, Chip, Empty, ErrorText, Loading, Mono, Row, Screen, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/data';
import { dateTime } from '../lib/format';
import { supabase } from '../lib/supabase';
import { C, F, FS, R } from '../lib/theme';

type Avis = { id: string; user_id: string; screen: string | null; platform: string | null; mood: 'top' | 'bof' | 'bug' | null; message: string; created_at: string; profiles: { pseudo: string } | null };

const MOOD: Record<string, { label: string; bg: string }> = {
  top: { label: 'Top', bg: C.khaki },
  bof: { label: 'Bof', bg: C.panel2 },
  bug: { label: 'Bug', bg: C.danger },
};

export default function AdminAvis() {
  const { isAdmin } = useAuth();
  const [mood, setMood] = useState<string | null>(null);
  const { data, loading, error } = useLoad(async () => {
    const { data: rows, error: e } = await supabase.from('feedback')
      .select('id, user_id, screen, platform, mood, message, created_at, profiles(pseudo)')
      .order('created_at', { ascending: false }).limit(200);
    if (e) throw new Error(e.message);
    return (rows ?? []) as unknown as Avis[];
  });

  if (!isAdmin) return <Screen><BackButton /><Empty>Réservé à l'admin.</Empty></Screen>;
  const list = (data ?? []).filter((a) => !mood || a.mood === mood);
  const count = (m: string) => (data ?? []).filter((a) => a.mood === m).length;

  return (
    <Screen>
      <BackButton to="/compte" />
      <View style={{ paddingTop: 12 }}>
        <Title>Avis</Title>
        <Mono style={{ marginTop: 6, marginBottom: 14 }}>{data?.length ?? 0} avis des testeurs, le plus récent d'abord</Mono>
      </View>
      <Row style={{ marginBottom: 16 }}>
        <Chip label={`Tous ${data?.length ?? 0}`} active={!mood} onPress={() => setMood(null)} />
        <Chip label={`Bugs ${count('bug')}`} active={mood === 'bug'} onPress={() => setMood('bug')} />
        <Chip label={`Bof ${count('bof')}`} active={mood === 'bof'} onPress={() => setMood('bof')} />
        <Chip label={`Top ${count('top')}`} active={mood === 'top'} onPress={() => setMood('top')} />
      </Row>
      {loading ? <Loading /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {!loading && list.length === 0 ? <Empty>Aucun avis{mood ? ' de ce type' : ''} pour l'instant.</Empty> : null}
      {list.map((a) => (
        <View key={a.id} style={s.card}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ gap: 8 }}>
              {a.mood ? <Badge label={MOOD[a.mood].label} color={MOOD[a.mood].bg} /> : null}
              <RunnerLink id={a.user_id} pseudo={a.profiles?.pseudo ?? '?'} />
            </Row>
            <Mono style={{ fontWeight: '500' }}>{dateTime(a.created_at)}</Mono>
          </Row>
          <Text style={s.msg}>{a.message}</Text>
          <Mono style={{ fontWeight: '500' }}>{[a.screen ? `écran ${a.screen}` : null, a.platform].filter(Boolean).join(', ')}</Mono>
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, gap: 10, marginBottom: 12 },
  msg: { fontFamily: F.body, fontSize: FS.md, lineHeight: 24, color: C.text },
});
