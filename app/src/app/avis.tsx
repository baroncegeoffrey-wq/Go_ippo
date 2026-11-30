// Avis des testeurs : une humeur, un message, envoyé dans la table feedback (lue par l'admin).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BackButton, Button, Chip, Row, Screen, Serif, Title } from '../components/ui';
import { supabase } from '../lib/supabase';
import { C, F, FS, R } from '../lib/theme';

const MOODS = [
  { id: 'top', label: "J'aime" },
  { id: 'bof', label: 'Pas clair' },
  { id: 'bug', label: 'Bug' },
] as const;

export default function Avis() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [mood, setMood] = useState<(typeof MOODS)[number]['id'] | null>(null);
  const [msg, setMsg] = useState('');
  const [sent, setSent] = useState(false);

  async function send() {
    if (msg.trim().length < 3) throw new Error('Écris au moins quelques mots');
    const { error } = await supabase.from('feedback').insert({
      mood, message: msg.trim(), screen: from ?? null,
      platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
    });
    if (error) throw new Error(error.code === '42P01' ? "Les avis ne sont pas encore activés côté serveur. Réessaie plus tard." : error.message);
    setSent(true); setMsg(''); setMood(null);
  }

  return (
    <Screen>
      <BackButton />
      <Title>Ton avis</Title>
      <Serif color={C.accent} style={{ marginTop: 8, marginBottom: 22 }}>Dis-nous tout, même le pire. Surtout le pire.</Serif>

      {sent ? (
        <View style={s.done}>
          <Serif size={28}>Reçu. Merci, ça nous aide vraiment.</Serif>
          <Row style={{ marginTop: 14 }}>
            <Button label="Un autre avis" variant="ghost" small onPress={() => setSent(false)} />
            <Button label="Retour à l'accueil" small onPress={() => router.navigate('/')} />
          </Row>
        </View>
      ) : (
        <>
          <Text style={s.label}>C'est plutôt…</Text>
          <Row style={{ marginBottom: 16 }}>
            {MOODS.map((m) => <Chip key={m.id} label={m.label} active={mood === m.id} onPress={() => setMood(mood === m.id ? null : m.id)} />)}
          </Row>
          <Text style={s.label}>Ton message</Text>
          <TextInput
            value={msg} onChangeText={setMsg} multiline maxLength={2000}
            placeholder="Ce qui t'a plu, ce qui bloque, ce qui manque. Si c'est un bug : sur quel écran, et ce que tu as fait juste avant."
            placeholderTextColor={C.dim} style={s.area} accessibilityLabel="Ton message"
          />
          <Text style={s.count}>{msg.length}/2000</Text>
          <Button label="Envoyer" color={C.accent} disabled={msg.trim().length < 3} onPress={send} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 12 },
  backText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text },
  label: { fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.text, marginBottom: 8 },
  area: { minHeight: 160, borderWidth: 1.5, borderColor: C.text, borderRadius: R.card, padding: 14, fontFamily: F.body, fontSize: FS.md, color: C.text, textAlignVertical: 'top', backgroundColor: C.panel },
  count: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, textAlign: 'right', marginTop: 6, marginBottom: 14 },
  done: { paddingVertical: 24, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
});
