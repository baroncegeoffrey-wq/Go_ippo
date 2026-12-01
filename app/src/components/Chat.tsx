import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { errMsg, rpc, supabase } from '../lib/supabase';
import { C, F, FS, R } from '../lib/theme';
import { maskText, splitMentions } from '../lib/chatFilter';
import { BTN_TEXT, ErrorText, Icon } from './ui';

type Msg = { id: string; channel_id: string; user_id: string | null; type: string; content: string | null; media_url: string | null; created_at: string };

export function Chat({ channelId, pseudos }: { channelId: string; pseudos: Record<string, string> }) {
  const { session } = useAuth();
  const me = session?.user.id;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const scroll = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  const [reported, setReported] = useState<Record<string, boolean>>({});
  const names = Object.values(pseudos);
  const myName = me ? pseudos[me] : undefined;
  // mention en cours de frappe : « @Me » propose Mehdi
  const typing = /@([A-Za-zÀ-ÖØ-öø-ÿ0-9_-]*)$/.exec(text)?.[1];
  const suggest = typing !== undefined ? names.filter((n) => n !== myName && n.toLowerCase().startsWith(typing.toLowerCase())).slice(0, 5) : [];
  async function report(id: string) {
    try { await rpc('report_message', { p_message_id: id, p_reason: null }); setReported((r) => ({ ...r, [id]: true })); }
    catch (e) {
      const m = errMsg(e);
      setErr(/could not find|does not exist|schema cache/i.test(m) ? 'Signalement bientôt disponible. En attendant : Réglages > Donner mon avis.' : m);
    }
  }

  const load = useCallback(async () => {
    const { data } = await supabase.from('messages').select('*').eq('channel_id', channelId).order('created_at').limit(200);
    setMsgs((data as Msg[]) ?? []);
    // « Mes messages » : ce chat est lu jusqu'ici
    rpc('mark_channel_read', { p_channel: channelId }).catch(() => {});
  }, [channelId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`chat-${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel_id=eq.${channelId}` },
        (p) => setMsgs((m) => (m.some((x) => x.id === (p.new as Msg).id) ? m : [...m, p.new as Msg])))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [channelId, load]);

  // photos du chat : bucket privé, liens signés
  useEffect(() => {
    const missing = msgs.filter((m) => m.type === 'photo' && m.media_url && !urls[m.media_url]);
    if (!missing.length) return;
    supabase.storage.from('chat-media').createSignedUrls(missing.map((m) => m.media_url!), 3600).then(({ data }) => {
      if (!data) return;
      setUrls((u) => { const n = { ...u }; data.forEach((d) => { if (d.path && d.signedUrl) n[d.path] = d.signedUrl; }); return n; });
    });
  }, [msgs, urls]);

  async function send() {
    const t = text.trim();
    if (!t) return;
    setErr(null); setText('');
    const { error } = await supabase.from('messages').insert({ channel_id: channelId, user_id: me, type: 'texte', content: t });
    if (error) { setErr(error.message); setText(t); }
  }

  async function sendPhoto() {
    try {
      setErr(null);
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (res.canceled) return;
      const a = res.assets[0];
      const blob = await (await fetch(a.uri)).blob();
      const ext = (a.mimeType ?? 'image/jpeg').split('/')[1] ?? 'jpg';
      const path = `${channelId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const up = await supabase.storage.from('chat-media').upload(path, blob, { contentType: a.mimeType ?? 'image/jpeg' });
      if (up.error) throw up.error;
      const { error } = await supabase.from('messages').insert({ channel_id: channelId, user_id: me, type: 'photo', media_url: path });
      if (error) throw error;
    } catch (e) { setErr(errMsg(e)); }
  }

  return (
    <View style={s.box}>
      <ScrollView ref={scroll as never} style={{ maxHeight: 380 }} contentContainerStyle={{ padding: 10, gap: 8 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {msgs.length === 0 ? <Text style={{ color: C.dim, textAlign: 'center', padding: 20 }}>Pas encore de message. Lance la conversation : chambrer, oui ; méchant, jamais.</Text> : null}
        {msgs.map((m) => {
          if (m.type === 'run') {
            return (
              <View key={m.id} style={s.run}>
                <Text style={s.runText}>▲ {m.content}</Text>
                {m.media_url ? <Image source={{ uri: m.media_url }} style={{ width: 120, height: 160, marginTop: 6, borderRadius: R.sq }} resizeMode="cover" /> : null}
              </View>
            );
          }
          const mine = m.user_id === me;
          return (
            <View key={m.id} style={[s.msg, mine ? s.mine : s.other, !mine && myName && m.content?.toLowerCase().includes(`@${myName.toLowerCase()}`) && s.mentioned]}>
              {!mine ? <Text style={s.author}>{pseudos[m.user_id ?? ''] ?? 'Joueur'}</Text> : null}
              {m.type === 'photo' && m.media_url ? (
                urls[m.media_url] ? <Image source={{ uri: urls[m.media_url] }} style={{ width: 220, height: 220, borderRadius: R.sq }} resizeMode="cover" /> : <Text style={{ color: C.dim }}>PHOTO…</Text>
              ) : (
                <Text style={{ color: mine ? C.cream : C.text, fontSize: FS.sm }}>
                  {splitMentions(maskText(m.content ?? ''), names).map((p, i) => (
                    <Text key={i} style={p.mention ? { fontWeight: '800', color: mine ? C.cream : C.accent } : undefined}>{p.text}</Text>
                  ))}
                </Text>
              )}
              {!mine && m.user_id ? (
                reported[m.id]
                  ? <Text style={s.report}>Signalé, merci</Text>
                  : <Text style={s.report} accessibilityRole="button" onPress={() => report(m.id)}>Signaler</Text>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
      {suggest.length ? (
        <View style={s.suggest}>
          {suggest.map((n) => (
            <Pressable key={n} accessibilityRole="button" onPress={() => setText(text.replace(/@[A-Za-zÀ-ÖØ-öø-ÿ0-9_-]*$/, `@${n} `))} style={s.suggestChip}>
              <Text style={{ ...BTN_TEXT, color: C.text }}>@{n}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={s.inputRow}>
        <Pressable onPress={sendPhoto} style={s.icon} accessibilityRole="button" accessibilityLabel="Envoyer une photo"><Text style={{ ...BTN_TEXT, color: C.text }}>PHOTO</Text></Pressable>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Message… (@ pour citer quelqu'un)" placeholderTextColor={C.dim} style={s.input} />
        <Pressable onPress={send} style={s.send} accessibilityRole="button" accessibilityLabel="Envoyer le message"><Icon name="send" color={C.bg} /></Pressable>
      </View>
      {err ? <ErrorText>{err}</ErrorText> : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: C.panel, borderRadius: R.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  msg: { maxWidth: '80%', padding: 10, borderRadius: R.card },
  mine: { alignSelf: 'flex-end', backgroundColor: C.dark },
  other: { alignSelf: 'flex-start', backgroundColor: C.panel2 },
  author: { color: C.dim, fontSize: FS.xs, fontFamily: F.mono, marginBottom: 2 },
  run: { alignSelf: 'center', backgroundColor: C.accent, paddingVertical: 6, paddingHorizontal: 12 },
  runText: { color: C.text, fontFamily: F.mono, fontSize: FS.xs },
  report: { fontFamily: F.body, fontSize: FS.xs, color: C.dim, marginTop: 4, textDecorationLine: 'underline' },
  mentioned: { borderWidth: 2, borderColor: C.accent },
  suggest: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line },
  suggestChip: { borderWidth: 1.5, borderColor: C.text, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: C.line, padding: 8, gap: 8 },
  icon: { padding: 6 },
  input: { flex: 1, color: C.text, backgroundColor: C.panel2, borderRadius: R.round, paddingHorizontal: 14, paddingVertical: 10, fontSize: FS.sm },
  send: { backgroundColor: C.text, width: 42, height: 42, borderRadius: R.round, alignItems: 'center', justifyContent: 'center' },
});
