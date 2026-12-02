import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { BackButton, BigNumber, Button, Card, Chip, ErrorText, H2, Input, Mono, P, Row, Screen, Serif, Tabs, Title } from '../components/ui';
import { hasDistricts, placeFromPoint, sectorOf } from '../lib/geo';
import { HealthCard } from '../components/HealthSync';
import { useAuth } from '../lib/auth';
import { dateTime, duration, km, pace } from '../lib/format';
import { parseGpx, type ParsedRun } from '../lib/gpx';
import { rpc, supabase } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';

type Result = { inserted: number; skipped: number };

export default function AddRun() {
  const [mode, setMode] = useState<'gpx' | 'capture'>('gpx');
  const { isAdmin, loading, profile } = useAuth();
  // Audit Gemini 02/12 : l'ajout à la main (GPX, capture déclarative) n'est plus dans l'interface depuis le 30/11,
  // mais l'adresse /run restait ouverte. Réservée à l'admin (secours démo) ; les coureurs passent par Health Connect.
  if (!loading && profile && !isAdmin) return <Redirect href="/" />;
  return (
    <Screen>
      <BackButton />
      <Title>{'Ajouter\nun run'}</Title>
      <View style={{ height: 22 }} />
      <View style={{ maxWidth: 640 }}>
        <HealthCard />
        <Serif size={28} style={{ marginTop: 10, marginBottom: 6 }}>Un run manque ?</Serif>
        <Tabs items={[{ id: 'gpx' as const, label: 'Fichier GPX (vérifié)' }, { id: 'capture' as const, label: "Capture d'écran" }]} value={mode} onChange={setMode} />
        {mode === 'gpx' ? <GpxImport /> : <CaptureForm />}
      </View>
    </Screen>
  );
}

function Done({ r }: { r: Result }) {
  return (
    <Card color={r.inserted ? C.khaki : C.dim}>
      <Text style={{ color: C.text, fontWeight: '900', fontSize: FS.md }}>
        {r.inserted ? 'Run ajouté. Tes km comptent pour toutes tes courses en cours.' : 'Run ignoré : déjà enregistré (ou un run plus long existe sur le même créneau).'}
      </Text>
      <Button label="Retour à l'accueil" small style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => router.navigate('/')} />
    </Card>
  );
}

function GpxImport() {
  const [run, setRun] = useState<ParsedRun | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [locating, setLocating] = useState(false);

  async function pick() {
    setErr(null); setRun(null); setRes(null); setCity(''); setDistrict('');
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/gpx+xml', 'application/xml', 'text/xml', '*/*'], copyToCacheDirectory: true });
    if (r.canceled) return;
    const text = await (await fetch(r.assets[0].uri)).text();
    let parsed: ParsedRun;
    try { parsed = parseGpx(text); } catch (e) { setErr((e as Error).message); return; }
    setRun(parsed);
    setLocating(true);
    const place = await placeFromPoint(parsed.start_lat, parsed.start_lng);
    setLocating(false);
    if (place) { setCity(place.city); setDistrict(place.district); }
  }

  return (
    <>
      <Card>
        <Serif size={22}>Où trouver mon fichier GPX ?</Serif>
        <P dim style={{ marginTop: 6 }}><Text style={{ fontWeight: '800', color: C.text }}>Garmin.</Text> Sur connect.garmin.com, ouvre ton activité, puis la roue crantée et « Exporter au format GPX ».</P>
        <P dim style={{ marginTop: 4 }}><Text style={{ fontWeight: '800', color: C.text }}>Strava.</Text> Sur strava.com, ouvre ton activité, puis le menu « … » et « Exporter GPX ».</P>
      </Card>
      <Button label="Choisir un fichier .gpx" onPress={pick} />
      {err ? <ErrorText>{err}</ErrorText> : null}
      {run ? (
        <Card color={C.accent} style={{ marginTop: 14 }}>
          {run.name ? <P dim>{run.name}</P> : null}
          <BigNumber value={km(run.distance_m, 2)} unit="km" />
          <P>{duration(run.duration_s)}, {pace(run.distance_m, run.duration_s)}, {dateTime(run.started_at)}</P>
          <P dim>{run.points} points GPS lus</P>
          <H2>Lieu du départ</H2>
          {locating ? <Mono>RECHERCHE DE LA VILLE…</Mono> : null}
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Input label="Ville" value={city} onChangeText={setCity} placeholder="Paris" /></View>
            {hasDistricts(city) ? <View style={{ flex: 1 }}><Input label="Arrondissement" value={district} onChangeText={setDistrict} placeholder="14e arr." /></View> : null}
          </Row>
          {!res ? (
            <Button label="Valider ce run" style={{ marginTop: 10 }} onPress={async () => {
              setRes(await rpc<Result>('sync_runs', { p_runs: [{
                source: 'gpx', external_id: `gpx-${run.started_at}`, data_origin: 'gpx', recording_method: 'gpx',
                started_at: run.started_at, ended_at: run.ended_at, duration_s: run.duration_s, distance_m: run.distance_m,
                city: city.trim() || null, district: sectorOf(city, district), start_lat: run.start_lat, start_lng: run.start_lng,
              }] }));
            }} />
          ) : null}
        </Card>
      ) : null}
      {res ? <Done r={res} /> : null}
    </>
  );
}

function CaptureForm() {
  const { session } = useAuth();
  const [img, setImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [kmTxt, setKm] = useState('');
  const [timeTxt, setTime] = useState('');
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const [hour, setHour] = useState('18:00');
  const [res, setRes] = useState<Result | null>(null);
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) setImg(r.assets[0]);
  }

  async function submit() {
    if (!img) throw new Error('Ajoute la capture de ton activité');
    const dist = Math.round(parseFloat(kmTxt.replace(',', '.')) * 1000);
    if (!dist || dist <= 0) throw new Error('Distance invalide (ex : 4,61)');
    const parts = timeTxt.split(':').map((x) => parseInt(x, 10));
    if (parts.some(Number.isNaN) || parts.length < 2) throw new Error('Durée invalide (ex : 28:12 ou 1:05:30)');
    const dur = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
    const [h, m] = hour.split(':').map((x) => parseInt(x, 10));
    const start = new Date();
    if (when === 'yesterday') start.setDate(start.getDate() - 1);
    start.setHours(h || 0, m || 0, 0, 0);
    if (start.getTime() > Date.now()) throw new Error("L'heure de départ est dans le futur");

    const blob = await (await fetch(img.uri)).blob();
    const ext = (img.mimeType ?? 'image/jpeg').split('/')[1] ?? 'jpg';
    const path = `${session!.user.id}/${Date.now()}.${ext}`;
    const up = await supabase.storage.from('run-proofs').upload(path, blob, { contentType: img.mimeType ?? 'image/jpeg' });
    if (up.error) throw up.error;
    const proof = supabase.storage.from('run-proofs').getPublicUrl(path).data.publicUrl;

    setRes(await rpc<Result>('sync_runs', { p_runs: [{
      source: 'capture', external_id: `capture-${start.toISOString()}`, data_origin: 'capture', recording_method: 'declaratif',
      started_at: start.toISOString(), ended_at: new Date(start.getTime() + dur * 1000).toISOString(),
      duration_s: dur, distance_m: dist, proof_url: proof,
      city: city.trim() || null, district: sectorOf(city, district),
    }] }));
  }

  if (res) return <Done r={res} />;

  return (
    <>
      <P dim style={{ marginBottom: 12 }}>La capture est visible par ton équipe dans le chat : pas de triche entre nous.</P>
      <Button label={img ? 'Changer la capture' : 'Choisir la capture'} variant="ghost" color={C.accent} onPress={pick} />
      {img ? <Image source={{ uri: img.uri }} style={{ width: 160, height: 260, marginVertical: 12, borderRadius: R.card }} resizeMode="cover" /> : <View style={{ height: 12 }} />}
      <Input label="Distance (km)" value={kmTxt} onChangeText={setKm} placeholder="4,61" keyboardType="decimal-pad" />
      <Input label="Durée" value={timeTxt} onChangeText={setTime} placeholder="28:12" />
      <P dim style={{ marginBottom: 6 }}>Quand ?</P>
      <Row style={{ marginBottom: 12 }}>
        <Chip label="Aujourd'hui" active={when === 'today'} onPress={() => setWhen('today')} />
        <Chip label="Hier" active={when === 'yesterday'} onPress={() => setWhen('yesterday')} />
      </Row>
      <Input label="Heure de départ" value={hour} onChangeText={setHour} placeholder="18:16" />
      <Row style={{ flexWrap: 'nowrap' }}>
        <View style={{ flex: 1 }}><Input label="Ville" value={city} onChangeText={setCity} placeholder="Paris" /></View>
        {hasDistricts(city) ? <View style={{ flex: 1 }}><Input label="Arrondissement" value={district} onChangeText={setDistrict} placeholder="14e arr." /></View> : null}
      </Row>
      <P dim style={{ marginTop: -4 }}>Sert au classement des Légendes de quartier.</P>
      <H2>{' '}</H2>
      <Button label="Ajouter ce run" onPress={submit} />
    </>
  );
}
