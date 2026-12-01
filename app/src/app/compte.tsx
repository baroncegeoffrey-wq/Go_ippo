// Réglages (ouverts depuis le Profil) : pseudo, visibilité et abonnements, avis, admin, déconnexion.
// Les stats sont sur le Profil, on ne les répète pas ici.
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BackButton, Badge, Button, Card, Chip, H2, Input, Mono, P, Row, Screen, Serif, Title } from '../components/ui';
import { SocialSettings } from '../components/SocialSettings';
import { useAuth } from '../lib/auth';
import { shortDate, useMyCity } from '../lib/city';
import { useLoad } from '../lib/data';
import { courseName, MODE_LABEL, STATUS_LABEL } from '../lib/format';
import { rpc, supabase } from '../lib/supabase';
import { C, F, FS, setThemeChoice, themeChoice } from '../lib/theme';

export default function Compte() {
  const { profile, isAdmin, signOut, refreshProfile } = useAuth();
  const [pseudo, setPseudo] = useState(profile?.pseudo ?? '');
  const [saved, setSaved] = useState(false);

  return (
    <Screen>
      <BackButton label="Profil" />
      <Title>Réglages</Title>
      <Serif color={C.accent} style={{ marginTop: 8 }}>Ton nom de coureur, qui te voit, qui tu suis.</Serif>

      <H2>Pseudo</H2>
      <Input label="Pseudo" value={pseudo} onChangeText={(t) => { setPseudo(t); setSaved(false); }} />
      <Button label={saved ? 'Enregistré' : 'Enregistrer'} small variant="ghost" style={{ alignSelf: 'flex-start' }}
        disabled={pseudo.trim().length < 2 || pseudo.trim() === profile?.pseudo}
        onPress={async () => {
          const { error } = await supabase.from('profiles').update({ pseudo: pseudo.trim() }).eq('id', profile!.id);
          if (error) throw new Error(error.message.includes('duplicate') ? 'Ce pseudo est déjà pris' : error.message);
          await refreshProfile(); setSaved(true);
        }} />

      {profile && 'home_city' in profile ? <HomeCity current={profile.home_city ?? null} onSaved={refreshProfile} /> : null}
      {profile && 'away_city' in profile ? <AwayCity /> : null}

      {profile ? <SocialSettings myId={profile.id} /> : null}

      <H2>Affichage</H2>
      {Platform.OS === 'web' ? (
        <Row style={{ marginBottom: 6 }}>
          {([['system', 'Comme mon appareil'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([v, l]) => (
            <Chip key={v} label={l} active={themeChoice() === v} onPress={() => setThemeChoice(v)} />
          ))}
        </Row>
      ) : <P dim>L'appli suit le mode clair ou sombre de ton téléphone.</P>}

      <H2>Ton avis</H2>
      <P dim>Un bug, un truc pas clair, une idée : ça arrive directement chez nous.</P>
      <Button label="Donner mon avis" color={C.accent} style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => router.push('/avis')} />

      {profile ? <MyData myId={profile.id} onDeleted={signOut} /> : null}

      {isAdmin ? <Admin onRunAdded={() => {}} /> : null}

      <View style={{ height: 28 }} />
      <Button label="Se déconnecter" confirm="Te déconnecter ?" variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start' }} onPress={signOut} />
    </Screen>
  );
}

/** Ville de rattachement : tes km comptent pour elle, et on te montre ses clubs et ses sorties */
function HomeCity({ current, onSaved }: { current: string | null; onSaved: () => Promise<void> }) {
  const [city, setCity] = useState(current ?? '');
  return (
    <>
      <H2>La ville que tu représentes</H2>
      <P dim style={{ marginBottom: 8 }}>Celle de ton club et de tes potes de course. Juste la ville, jamais ton adresse. En vacances ? Utilise plutôt « En déplacement » juste en dessous.</P>
      <Input label="Ville" value={city} onChangeText={setCity} placeholder="Ex : Gentilly" autoCapitalize="words" />
      <Button label="Enregistrer" small variant="ghost" style={{ alignSelf: 'flex-start' }} disabled={city.trim().length < 2 || city.trim() === current}
        onPress={async () => { await rpc('set_home_city', { p_city: city.trim() }); await onSaved(); }} />
    </>
  );
}

/**
 * En déplacement (demande de Geoffrey, 01/12) : le temps d'un séjour, l'appli te montre les clubs, sorties et
 * courses de la ville où tu es. Tu restes dans ton club et tes km comptent toujours pour lui.
 */
function AwayCity() {
  const { away, awayUntil, home, refresh } = useMyCity();
  const [city, setCity] = useState('');
  const [days, setDays] = useState(7);
  return (
    <>
      <H2>En déplacement</H2>
      {away ? (
        <>
          <P>Tu es à <Text style={{ fontWeight: '800' }}>{away}</Text> jusqu'au {shortDate(awayUntil!)}. Tu vois ses clubs, ses sorties et ses courses. Tes km comptent toujours pour ton club.</P>
          <Button label={home ? `Je rentre à ${home}` : 'Je suis rentré'} small variant="ghost" style={{ alignSelf: 'flex-start', marginTop: 10 }}
            onPress={async () => { await rpc('set_away_city', { p_city: null }); await refresh(); }} />
        </>
      ) : (
        <>
          <P dim style={{ marginBottom: 8 }}>En vacances ou en déplacement ? Le temps du séjour, découvre les clubs et les sorties du coin. Tu restes dans ton club, tes km comptent toujours pour lui.</P>
          <Input label="Je suis à" value={city} onChangeText={setCity} placeholder="Ex : Lyon" autoCapitalize="words" />
          <Row style={{ marginBottom: 10 }}>
            {[3, 7, 14].map((d) => <Chip key={d} label={`${d} jours`} active={days === d} onPress={() => setDays(d)} />)}
          </Row>
          <Button label="C'est parti" small variant="ghost" style={{ alignSelf: 'flex-start' }} disabled={city.trim().length < 2}
            onPress={async () => { await rpc('set_away_city', { p_city: city.trim(), p_days: days }); setCity(''); await refresh(); }} />
        </>
      )}
    </>
  );
}

/**
 * RGPD (retour Max 01/12) : récupérer ses données et supprimer son compte.
 * L'export est assemblé ici à partir des fonctions existantes (rien de nouveau en base).
 * La suppression appelle delete_my_account (supabase/a-appliquer/) : tant qu'elle n'est pas en base, on le dit.
 */
function MyData({ myId, onDeleted }: { myId: string; onDeleted: () => Promise<void> }) {
  const [done, setDone] = useState<string | null>(null);
  async function exportAll() {
    const safe = async (fn: string, args?: Record<string, unknown>) => { try { return await rpc(fn, args); } catch { return null; } };
    const [profil, runs, club, sorties, messages] = await Promise.all([
      safe('get_profile', { p_user: myId }), safe('my_runs'), safe('my_secte'), safe('my_club_outings'), safe('my_inbox'),
    ]);
    const data = { exporte_le: new Date().toISOString(), profil, runs, club, sorties, conversations: messages };
    const json = JSON.stringify(data, null, 2);
    if (Platform.OS !== 'web') throw new Error('Export disponible sur le site pour l\'instant (go-ippo.netlify.app)');
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `go-ippo-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    setDone('Fichier téléchargé.');
  }
  async function remove() {
    try { await rpc('delete_my_account'); } catch (e) {
      const m = (e as Error).message;
      if (/could not find|does not exist|schema cache/i.test(m)) throw new Error('Suppression bientôt disponible. En attendant, demande-la via « Donner mon avis » : on s\'en occupe sous 30 jours.');
      throw e;
    }
    await onDeleted();
  }
  return (
    <>
      <H2>Mes données</H2>
      <P dim>Tout ce que Go Ippo garde sur toi (profil, runs, club, sorties, conversations), dans un fichier.</P>
      <Button label="Télécharger mes données" small variant="ghost" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={exportAll} />
      {done ? <Mono style={{ marginTop: 6 }}>{done.toUpperCase()}</Mono> : null}
      <P dim style={{ marginTop: 16 }}>Supprimer ton compte efface ton profil, tes runs et tes réponses. Tes messages restent, sans ton nom. Capitaine d'un club avec des membres ? Nomme d'abord un autre capitaine.</P>
      <Button label="Supprimer mon compte" confirm="Tout effacer ? Appuie encore" small variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={remove} />
    </>
  );
}

const st = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 12 },
  backText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.sm, color: C.text },
});

/** Messages signalés dans les chats (table message_reports, SQL à appliquer) : caché tant qu'elle n'existe pas */
function AdminReports() {
  const { data, error, reload } = useLoad(async () => {
    const { data: rows, error: e } = await supabase.from('message_reports')
      .select('id, reason, created_at, message_id, messages(content)').eq('status', 'ouvert').order('created_at', { ascending: false }).limit(30);
    if (e) throw new Error(e.message);
    return (rows ?? []) as unknown as { id: string; reason: string | null; created_at: string; message_id: string; messages: { content: string | null } | null }[];
  });
  if (error || !data) return null;
  return (
    <Card>
      <P style={{ marginBottom: 8 }}>Messages signalés : {data.length || 'aucun'}</P>
      {data.map((r) => (
        <View key={r.id} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 8, gap: 6 }}>
          <Serif size={17}>« {r.messages?.content ?? 'message supprimé'} »</Serif>
          <Row>
            <Button label="Supprimer le message" small variant="ghost" color={C.danger} confirm="Supprimer ?" onPress={async () => {
              await supabase.from('messages').delete().eq('id', r.message_id); reload();
            }} />
            <Button label="Rien à signaler" small variant="ghost" onPress={async () => {
              await supabase.from('message_reports').update({ status: 'traite' }).eq('id', r.id); reload();
            }} />
          </Row>
        </View>
      ))}
    </Card>
  );
}

function Admin({ onRunAdded }: { onRunAdded: () => void }) {
  const all = useLoad(async () => {
    const { data } = await supabase.from('challenges').select('*').in('status', ['inscriptions', 'en_cours']).order('starts_at');
    return (data ?? []) as { id: string; name: string; status: string; mode: string }[];
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [kmTxt, setKm] = useState('5');
  return (
    <>
      <H2>Admin (démo)</H2>
      <Card>
        <P style={{ marginBottom: 8 }}>Les avis envoyés par les testeurs (bugs, trucs pas clairs, idées).</P>
        <Button label="Lire les avis" small onPress={() => router.push('/admin-avis')} />
        <Button label="Réponses au questionnaire" small style={{ marginTop: 8 }} onPress={() => router.push('/admin-questionnaire')} />
      </Card>
      <AdminReports />
      <Card>
        <P style={{ marginBottom: 8 }}>Défis entre clubs : former les duels maintenant (au lieu d'attendre lundi 00:00).</P>
        <Button label="Former les défis entre clubs" small color={C.accent} onPress={async () => {
          const n = await rpc<number>('form_missions_now'); setMsg(`${n} défi(s) lancé(s)`); all.reload();
        }} />
        {msg ? <Mono style={{ marginTop: 6 }}>{msg.toUpperCase()}</Mono> : null}
      </Card>
      <Card>
        <P style={{ marginBottom: 8 }}>Run de démo à ton nom (départ maintenant).</P>
        <Input label="Distance (km)" value={kmTxt} onChangeText={setKm} keyboardType="decimal-pad" />
        <Button label="Ajouter le run démo" small color={C.accent} onPress={async () => {
          const dist = Math.round(parseFloat(kmTxt.replace(',', '.')) * 1000);
          const start = new Date(); const end = new Date(start.getTime() + Math.round(dist * 0.36) * 1000);
          const r = await rpc<{ inserted: number }>('sync_runs', { p_runs: [{ source: 'manual_demo', external_id: `demo-${start.toISOString()}`, recording_method: 'manual',
            started_at: start.toISOString(), ended_at: end.toISOString(), duration_s: Math.round(dist * 0.36), distance_m: dist }] });
          setMsg(r.inserted ? 'Run démo ajouté' : 'Run démo ignoré');
          onRunAdded();
        }} />
      </Card>
      <Mono style={{ marginBottom: 8 }}>COURSES ACTIVES (LANCER / TERMINER DEPUIS LA PAGE DE LA COURSE)</Mono>
      {all.data?.map((c) => (
        <Card key={c.id} onPress={() => router.push(`/course/${c.id}`)}>
          <Text style={{ fontFamily: F.body, fontWeight: '800', color: C.text }}>{courseName(c)}</Text>
          <Row><Badge label={MODE_LABEL[c.mode] ?? c.mode} /><Badge label={STATUS_LABEL[c.status] ?? c.status} /></Row>
        </Card>
      ))}
    </>
  );
}
