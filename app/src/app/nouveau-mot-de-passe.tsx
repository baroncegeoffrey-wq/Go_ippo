// Nouveau mot de passe : on arrive ici par le lien « Mot de passe oublié » reçu par email.
// Le lien connecte déjà la personne (Supabase lit le jeton dans l'adresse) : il reste à choisir le mot de passe.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Empty, Input, P, Screen, Serif, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';

export default function NouveauMotDePasse() {
  const { session } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [done, setDone] = useState(false);

  async function save() {
    if (pw.length < 6) throw new Error('6 caractères minimum');
    if (pw !== pw2) throw new Error('Les deux mots de passe ne sont pas les mêmes');
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) throw new Error(error.message.includes('different') ? 'Choisis un mot de passe différent de l\'ancien' : error.message);
    setDone(true);
  }

  return (
    <Screen>
      <View style={{ paddingTop: 24, maxWidth: 460 }}>
        <Title>Nouveau mot de passe</Title>
        {!session ? (
          <Empty>Ce lien a expiré ou a déjà servi. Redemande un lien depuis « Mot de passe oublié ? ».</Empty>
        ) : done ? (
          <>
            <Serif color={C.accent} style={{ marginVertical: 16 }}>C'est fait. Ton nouveau mot de passe est enregistré.</Serif>
            <Button label="Aller à l'accueil" onPress={() => router.replace('/')} />
          </>
        ) : (
          <>
            <P dim style={{ marginVertical: 14 }}>Choisis ton nouveau mot de passe (6 caractères minimum).</P>
            <Input label="Nouveau mot de passe" value={pw} onChangeText={setPw} secureTextEntry placeholder="••••••" />
            <Input label="Encore une fois" value={pw2} onChangeText={setPw2} secureTextEntry placeholder="••••••" />
            <Button label="Enregistrer" onPress={save} />
          </>
        )}
      </View>
    </Screen>
  );
}
