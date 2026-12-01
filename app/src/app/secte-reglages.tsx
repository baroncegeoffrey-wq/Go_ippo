// Réglages de la secte (roue sur la page Secte) : nom, devise, couleur, puis la zone dangereuse.
// Le gourou modifie tout ; un disciple ne voit que « Quitter la secte ».
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SecteBanner, UniversePicker } from '../components/SecteUniverse';
import { BackButton, Button, ErrorText, H2, Input, Loading, P, Screen, Serif, Title } from '../components/ui';
import { useLoad } from '../lib/data';
import { rpc, supabase } from '../lib/supabase';
import { C, F, FS } from '../lib/theme';
import type { MySecte } from './secte';

export default function SecteReglages() {
  const { data: s, loading, error, reload } = useLoad(() => rpc<MySecte | null>('my_secte'));
  if (loading) return <Screen><Loading /></Screen>;
  if (error) return <Screen><ErrorText>{error}</ErrorText></Screen>;
  if (!s) return <Screen><BackButton to="/secte" label="Club" /><P dim style={{ marginTop: 20 }}>Tu n'as pas de club.</P></Screen>;
  return (
    <Screen>
      <BackButton to="/secte" label="Club" />
      <Title>Réglages</Title>
      <Serif color={C.accent} style={{ marginTop: 8, marginBottom: 6 }}>{s.secte.name}</Serif>
      <ClubSettings s={s} reload={reload} />
    </Screen>
  );
}

/** Le contenu des réglages, aussi affiché dans l'onglet « Réglages » de la page Club (retour Max 01/12) */
export function ClubSettings({ s, reload }: { s: MySecte; reload: () => void }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [color, setColor] = useState('#B9A6FF');
  const [saved, setSaved] = useState(false);
  // ville du club (colonne sectes.city, SQL à appliquer) : le champ n'apparaît que si la colonne existe
  const row = useLoad(async () => ((await supabase.from('sectes').select('*').eq('id', s.secte.id).single()).data ?? null) as { city?: string | null } | null, [s.secte.id]);
  const cityCol = !!row.data && 'city' in row.data;
  const [cityTxt, setCityTxt] = useState('');
  useEffect(() => { setCityTxt(row.data?.city ?? ''); }, [row.data]);

  useEffect(() => {
    if (!s) return;
    setName(s.secte.name); setDesc(s.secte.description ?? ''); setColor(s.secte.color);
  }, [s]);

  const gourou = s.my_role === 'gourou';
  const changed = name.trim() !== s.secte.name || desc.trim() !== (s.secte.description ?? '') || color !== s.secte.color
    || (cityCol && cityTxt.trim() !== (row.data?.city ?? ''));

  async function save() {
    if (name.trim().length < 2) throw new Error('Le nom doit faire au moins 2 caractères');
    const { error: e } = await supabase.from('sectes')
      .update({ name: name.trim(), description: desc.trim() || null, color, ...(cityCol ? { city: cityTxt.trim() || null } : {}) }).eq('id', s.secte.id);
    if (e) throw new Error(e.message.includes('duplicate') ? 'Ce nom de club est déjà pris' : e.message);
    setSaved(true); reload(); row.reload();
  }

  return (
    <View>
      {gourou ? (
        <>
          <H2>Nom et devise</H2>
          <Input label="Nom du club" value={name} onChangeText={(t) => { setName(t); setSaved(false); }} />
          <Input label="Devise" value={desc} onChangeText={(t) => { setDesc(t); setSaved(false); }} placeholder="Votre credo" />
          {cityCol ? <Input label="La ville que représente le club" value={cityTxt} onChangeText={(t) => { setCityTxt(t); setSaved(false); }} placeholder="Ex : Gentilly" autoCapitalize="words" /> : null}

          <H2>Couleur</H2>
          <UniversePicker value={color} onChange={(c) => { setColor(c); setSaved(false); }} />

          <Text style={{ fontFamily: F.body, fontWeight: '700', fontSize: FS.sm, color: C.text, marginTop: 18, marginBottom: 8 }}>Aperçu</Text>
          <SecteBanner name={name || s.secte.name} color={color} description={desc || null} right={`${s.members.length} membre${s.members.length > 1 ? 's' : ''}`} />
          <Button label={saved && !changed ? 'Enregistré' : 'Enregistrer'} color={C.accent} disabled={!changed}
            style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={save} />
        </>
      ) : (
        <P dim style={{ marginTop: 12 }}>Seul le capitaine peut changer le nom, la devise et la couleur.</P>
      )}

      <View style={{ marginTop: 36, paddingTop: 18, borderTopWidth: 2, borderTopColor: C.danger }}>
        <H2 style={{ marginTop: 0, color: C.danger }}>Zone dangereuse</H2>
        {gourou ? (
          <>
            <P dim style={{ marginBottom: 10 }}>Dissoudre efface le club pour tous ses membres. Pour partir sans tout effacer, nomme d'abord un autre capitaine (page Club, liste des membres).</P>
            {(s.members.filter((m) => m.role === 'gourou').length > 1) ? (
              <Button label="Quitter le club" confirm="Quitter ? Appuie encore" variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start', marginBottom: 10 }}
                onPress={async () => { await rpc('leave_secte'); reload(); router.navigate('/secte'); }} />
            ) : null}
            <Button label="Dissoudre le club" confirm="Tout sera effacé. Sûr ?" variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start' }}
              onPress={async () => { await rpc('dissolve_secte', { p_secte_id: s.secte.id }); reload(); router.navigate('/secte'); }} />
          </>
        ) : (
          <Button label="Quitter le club" confirm="Quitter ? Appuie encore" variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start' }}
            onPress={async () => { await rpc('leave_secte'); reload(); router.navigate('/secte'); }} />
        )}
      </View>
    </View>
  );
}
