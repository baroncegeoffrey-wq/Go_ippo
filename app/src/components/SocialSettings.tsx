import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { rpc } from '../lib/supabase';
import { C, F, FS } from '../lib/theme';
import { Button, Card, Chip, H2, Input, Mono, P, Row, TextLink } from './ui';

type Mini = { user_id: string; pseudo: string; status?: string };
type Follows = { visibility: 'public' | 'secret'; requests: Mini[]; followers: Mini[]; following: Mini[] };

export function RunnerLink({ id, pseudo, style }: { id: string; pseudo: string; style?: object }) {
  return (
    // nom cliquable sans soulignement (retour de Geoffrey 30/11 : le soulignement rouge faisait faute d'orthographe) ;
    // même police que le texte autour, on sait qu'il est cliquable parce qu'il réagit au toucher
    <Pressable accessibilityRole="link" accessibilityLabel={`Voir le profil de ${pseudo}`} onPress={() => router.push(`/profil/${id}`)} hitSlop={8}>
      {({ pressed }) => <Text style={[{ fontFamily: F.body, color: C.text, fontWeight: '700', fontSize: FS.md, opacity: pressed ? 0.5 : 1 }, style]}>{pseudo}</Text>}
    </Pressable>
  );
}

/** Réglages public / secret, demandes d'abonnement, abonnés, recherche de coureurs */
export function SocialSettings({ myId }: { myId: string }) {
  const f = useLoad(() => rpc<Follows>('my_follows'));
  const [q, setQ] = useState('');
  const found = useLoad(async () => (q.trim().length < 2 ? [] : rpc<Mini[]>('search_profiles', { p_query: q.trim() })), [q]);
  const d = f.data;

  return (
    <>
      <H2>Mon profil</H2>
      <Row>
        <Chip label="Public" active={d?.visibility === 'public'} onPress={async () => { await rpc('set_visibility', { p_visibility: 'public' }); f.reload(); }} />
        <Chip label="Secret" active={d?.visibility === 'secret'} onPress={async () => { await rpc('set_visibility', { p_visibility: 'secret' }); f.reload(); }} />
      </Row>
      <P dim style={{ marginTop: 6, fontSize: FS.btn }}>
        {d?.visibility === 'secret'
          ? 'Secret : on voit ton pseudo et ton club. Tes perfs seulement pour les abonnés que tu acceptes. Tu n’apparais pas dans les Légendes.'
          : 'Public : tout le monde voit tes perfs et peut te suivre. Tu peux devenir Légende de ton quartier.'}
      </P>

      {(d?.requests.length ?? 0) > 0 ? (
        <>
          <H2>Demandes d'abonnement ({d!.requests.length})</H2>
          {d!.requests.map((r) => (
            <Card key={r.user_id} color={C.accent}>
              <Row style={{ justifyContent: 'space-between' }}>
                <RunnerLink id={r.user_id} pseudo={r.pseudo} />
                <Row>
                  <Button label="Accepter" small color={C.khaki} onPress={async () => { await rpc('answer_follow', { p_follower: r.user_id, p_accept: true }); f.reload(); }} />
                  <Button label="Refuser" small variant="ghost" onPress={async () => { await rpc('answer_follow', { p_follower: r.user_id, p_accept: false }); f.reload(); }} />
                </Row>
              </Row>
            </Card>
          ))}
        </>
      ) : null}

      <H2>{d?.followers.length ?? 0} abonné{(d?.followers.length ?? 0) > 1 ? 's' : ''}, {d?.following.length ?? 0} suivi{(d?.following.length ?? 0) > 1 ? 's' : ''}</H2>
      <Row>
        {d?.following.map((m) => (
          <Chip key={m.user_id} label={`${m.pseudo}${m.status === 'en_attente' ? ' (en attente)' : ''}`} onPress={() => router.push(`/profil/${m.user_id}`)} />
        ))}
        {d && d.following.length === 0 ? <P dim>Tu ne suis personne pour l'instant.</P> : null}
      </Row>

      <View style={{ height: 12 }} />
      <Input label="Trouver un coureur" value={q} onChangeText={setQ} placeholder="Pseudo…" />
      {found.data?.filter((r) => r.user_id !== myId).map((r) => (
        <Row key={r.user_id} style={{ justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.soft }}>
          <RunnerLink id={r.user_id} pseudo={r.pseudo} />
          <TextLink label="Voir le profil" onPress={() => router.push(`/profil/${r.user_id}`)} />
        </Row>
      ))}
    </>
  );
}
