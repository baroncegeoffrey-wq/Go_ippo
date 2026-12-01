import { useState } from 'react';
// Page publique d'une secte (on y arrive en touchant son nom) : bannière, gourou, membres, dernières courses.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { SecteBanner } from '../../components/SecteUniverse';
import { RunnerLink } from '../../components/SocialSettings';
import { BackButton, Badge, Button, Input, Card, ErrorText, H2, Loading, P, Row, Screen, ScrollList, SearchField, StatusBadge, normName } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { type Challenge, useLoad } from '../../lib/data';
import { courseName, dateTime, MODE_LABEL } from '../../lib/format';
import { rpc, supabase } from '../../lib/supabase';
import { C, F, FS, wide } from '../../lib/theme';

type Row_ = { user_id: string; role: 'gourou' | 'disciple'; profiles: { pseudo: string } | null };

export default function SectePublique() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { data, loading, error, reload } = useLoad(async () => {
    const [s, m, c, mine] = await Promise.all([
      supabase.from('sectes').select('id, name, description, color').eq('id', id).single(),
      supabase.from('secte_members').select('user_id, role, profiles(pseudo)').eq('secte_id', id),
      // les défis entre clubs portent le club sur l'équipe (teams.secte_id), pas sur la course (audit 01/12)
      supabase.from('teams').select('challenges(*)').eq('secte_id', id),
      rpc<string | null>('my_secte_id'),
    ]);
    const me = (await supabase.auth.getUser()).data.user?.id;
    const req = me ? await supabase.from('secte_join_requests').select('status').eq('secte_id', id).eq('user_id', me)
      .order('created_at', { ascending: false }).limit(1).maybeSingle() : null;
    // une seule demande à la fois (retour Max 01/12) : ma demande en attente dans un AUTRE club
    const other = me ? await supabase.from('secte_join_requests').select('secte_id, sectes(name)').eq('user_id', me)
      .eq('status', 'en_attente').neq('secte_id', id).limit(1).maybeSingle() : null;
    const otherPending = other?.data ? { id: (other.data as { secte_id: string }).secte_id, name: ((other.data as unknown as { sectes: { name: string } | null }).sectes?.name) ?? 'un autre club' } : null;
    if (s.error) throw new Error('Club introuvable');
    const members = ((m.data ?? []) as unknown as Row_[])
      .map((r) => ({ user_id: r.user_id, role: r.role, pseudo: r.profiles?.pseudo ?? '?' }))
      .sort((a, b) => (a.role === 'gourou' ? -1 : b.role === 'gourou' ? 1 : a.pseudo.localeCompare(b.pseudo)));
    return { s: s.data as { id: string; name: string; description: string | null; color: string }, members, courses: ((c.data ?? []) as unknown as { challenges: Challenge | null }[])
      .map((t) => t.challenges).filter((x): x is Challenge => !!x && x.status !== 'annule')
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 3), mySecte: mine, myRequest: (req?.data?.status ?? null) as string | null, otherPending };
  }, [id]);

  const [dq, setDq] = useState('');
  const [msg, setMsg] = useState('');
  if (loading) return <Screen><Loading /></Screen>;
  if (error || !data) return <Screen><BackButton /><ErrorText>{error}</ErrorText></Screen>;
  const { s, members, courses, mySecte, myRequest, otherPending } = data;
  // Ta propre secte : la vraie page, c'est l'onglet Secte
  if (mySecte === s.id) return <Redirect href="/secte" />;
  const gourous = members.filter((x) => x.role === 'gourou').map((x) => x.pseudo);
  const disciples = members.filter((x) => x.role !== 'gourou').sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));

  return (
    <Screen>
      <BackButton />
      <View style={{ height: 12 }} />
      <SecteBanner name={s.name} color={s.color} description={s.description} right={`${members.length} membre${members.length > 1 ? 's' : ''}`} />
      {gourous.length ? <P dim style={{ marginTop: 8 }}>{gourous.length > 1 ? 'Capitaines' : 'Capitaine'} : {gourous.join(', ')}</P> : null}
      {!mySecte && session && myRequest === 'en_attente' ? (
        <Row style={{ marginTop: 12 }}>
          <Badge label="Demande envoyée" color={C.accent} />
          <Button label="Annuler" small variant="ghost" onPress={async () => { await rpc('cancel_join_request', { p_secte_id: s.id }); reload(); }} />
        </Row>
      ) : !mySecte && session && otherPending ? (
        <View style={{ marginTop: 14, gap: 8 }}>
          <Button label="Demander à entrer" disabled style={{ alignSelf: 'flex-start' }} onPress={() => undefined} />
          <P dim>Tu as déjà une demande en attente chez {otherPending.name}. Une seule demande à la fois : annule-la pour demander ici.</P>
          <Row>
            <Button label={`Voir ${otherPending.name}`} small variant="ghost" onPress={() => router.push(`/secte/${otherPending.id}`)} />
            <Button label="Annuler cette demande" small variant="ghost" color={C.danger} onPress={async () => { await rpc('cancel_join_request', { p_secte_id: otherPending.id }); reload(); }} />
          </Row>
        </View>
      ) : !mySecte && session ? (
        <>
          {/* un mot pour le gourou, facultatif (la base le gardait déjà, l'écran ne le proposait pas) */}
          <View style={{ marginTop: 14 }}>
            <Input label="Un mot pour le capitaine (facultatif)" value={msg} onChangeText={setMsg} maxLength={200}
              placeholder="Ex : je cours 3 fois par semaine à Montsouris" multiline />
          </View>
          <Button label="Demander à entrer" color={C.accent} style={{ alignSelf: 'flex-start' }}
            onPress={async () => { await rpc('request_join_secte', { p_secte_id: s.id, p_message: msg.trim() || null }); setMsg(''); reload(); }} />
          {myRequest === 'refusee' ? <P dim style={{ marginTop: 6 }}>Ta dernière demande a été refusée.</P> : null}
        </>
      ) : null}

      {/* même nombre que la bannière (audit 01/12) : les capitaines sont listés au-dessus, on les compte quand même */}
      <H2>Membres <Text style={{ color: C.dim }}>{members.length}</Text></H2>
      {members.length > 5 ? <SearchField value={dq} onChangeText={setDq} placeholder="Chercher un membre…" /> : null}
      <ScrollList key={dq} items={[...members.filter((x) => x.role === 'gourou'), ...disciples].filter((m) => !dq.trim() || normName(m.pseudo).includes(normName(dq)))} keyOf={(m) => m.user_id} rows={10} rowH={50} render={(m) => (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 50, borderBottomWidth: 1, borderBottomColor: C.line, paddingTop: 12 }}>
          <RunnerLink id={m.user_id} pseudo={m.pseudo} style={{ fontFamily: F.body, fontWeight: '700', fontSize: FS.md, color: C.text }} />
          {m.role === 'gourou' ? <Text style={{ fontFamily: F.body, fontWeight: '800', fontSize: FS.xs, letterSpacing: 0.4, color: C.khaki }}>CAPITAINE</Text> : null}
        </View>
      )} />

      <H2>Dernières courses</H2>
      {courses.length === 0 ? <P dim>Aucune course pour l'instant.</P> : null}
      {courses.map((c) => (
        <Card key={c.id} onPress={() => router.push(`/course/${c.id}`)}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Text style={{ flex: 1, fontFamily: F.display, fontWeight: '800', fontSize: FS.md, color: C.text, ...wide(115) }}>{courseName(c)}</Text>
            <StatusBadge status={c.status} />
          </Row>
          <P dim>{MODE_LABEL[c.mode]}, départ {dateTime(c.starts_at)}, {c.duration_days} jours</P>
        </Card>
      ))}
    </Screen>
  );
}
