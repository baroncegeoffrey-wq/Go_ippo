// Sorties en vrai d'un run club : le capitaine propose une date et un lieu, chaque membre répond « Je viens » ou
// « Pas cette fois ». Rien d'obligatoire : on peut jouer toute l'année sans jamais venir (c'est le principe du club).
import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLoad } from '../lib/data';
import { km, parisMidnightIn } from '../lib/format';
import { errMsg, rpc } from '../lib/supabase';
import { C, F, FS, R, wide } from '../lib/theme';
import { Badge, Button, Chip, Empty, ErrorText, H2, Input, Loading, P, Row, Serif } from './ui';

export type Outing = {
  id: string; title: string; starts_at: string; meeting_place: string; city: string | null; distance_m: number | null;
  pace: 'tranquille' | 'modere' | 'soutenu'; family: boolean; notes: string | null; status: 'prevue' | 'annulee';
  captain: string | null; upcoming: boolean; audience?: 'tous' | 'debutants' | 'femmes'; ran_together?: number | null; yes: { user_id: string; pseudo: string }[]; no_count: number; my_answer: 'oui' | 'non' | null;
};

const PACE: Record<Outing['pace'], string> = { tranquille: 'Tranquille, on papote', modere: 'Modéré', soutenu: 'Soutenu' };
const AUDIENCE = { tous: 'Tout le monde', debutants: 'Spéciale débutants', femmes: 'Entre femmes' } as const;
const HOURS = ['08:00', '09:30', '10:30', '12:30', '18:30', '19:30'];
const DISTANCES = [5000, 8000, 10000];
const tz = 'Europe/Paris';
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' });
const hourLabel = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' });

export function Outings({ captain }: { captain: boolean }) {
  const { data, loading, error, reload } = useLoad(() => rpc<Outing[]>('my_club_outings'));
  const [open, setOpen] = useState(false);
  const upcoming = (data ?? []).filter((o) => o.upcoming && o.status === 'prevue');
  const past = (data ?? []).filter((o) => !o.upcoming || o.status === 'annulee');

  return (
    <View style={{ marginTop: 16 }}>
      <Serif color={C.dim} size={17} style={{ marginBottom: 12 }}>
        L'actu du club : l'objectif du mois et les sorties proposées par le capitaine pour courir ensemble en vrai. Pas obligé : les km comptent aussi quand chacun court de son côté.
      </Serif>
      <ClubGoal captain={captain} />
      {captain && !open ? <Button label="+ Proposer une sortie" color={C.accent} style={{ alignSelf: 'flex-start', marginBottom: 16 }} onPress={() => setOpen(true)} /> : null}
      {captain && open ? <OutingForm onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} /> : null}
      {loading ? <Loading /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {!loading && upcoming.length === 0 ? (
        <Empty>{captain ? 'Pas encore de sortie. Propose la première : un footing tranquille le week-end, c\'est parfait pour se rencontrer.' : 'Pas encore de sortie prévue. Ton capitaine en proposera bientôt : en attendant, cumulez des km !'}</Empty>
      ) : null}
      {upcoming.map((o) => <OutingCard key={o.id} o={o} captain={captain} reload={reload} />)}
      {past.length > 0 ? (
        <>
          <H2>Passées ou annulées</H2>
          {past.map((o) => (
            <View key={o.id} style={s.past}>
              <Text style={s.pastTitle}>{o.title}</Text>
              <P dim>{dayLabel(o.starts_at)}, {o.status === 'annulee' ? 'annulée' : `${o.yes.length} inscrit${o.yes.length > 1 ? 's' : ''}`}
                {o.status !== 'annulee' && o.ran_together ? `, ${o.ran_together} ont couru ensemble ✓` : ''}</P>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

function OutingCard({ o, captain, reload, compact }: { o: Outing; captain: boolean; reload: () => void; compact?: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  const answer = async (a: 'oui' | 'non') => { setErr(null); try { await rpc('answer_outing', { p_outing_id: o.id, p_answer: a }); reload(); } catch (e) { setErr(errMsg(e)); } };
  return (
    <View style={s.card}>
      <View style={s.date}>
        <Text style={s.day}>{dayLabel(o.starts_at).toUpperCase()}</Text>
        <Text style={s.hour}>{hourLabel(o.starts_at)}</Text>
      </View>
      <View style={{ padding: 16, gap: 8 }}>
        <Text style={s.title}>{o.title}</Text>
        <P>Rendez-vous : {o.meeting_place}{o.city ? `, ${o.city}` : ''}</P>
        {/* version accueil : l'essentiel (distance, allure, « personne ne reste derrière ») ; le reste dans l'onglet Actu */}
        {compact ? (
          <Row style={{ gap: 6 }}>
            {o.distance_m || o.pace ? <Badge label={`${o.distance_m ? `${km(o.distance_m, 0)} km, ` : ''}${PACE[o.pace].toLowerCase()}`} /> : null}
            {o.audience && o.audience !== 'tous' ? <Badge label={AUDIENCE[o.audience]} color={C.accent} /> : null}
            {o.pace === 'tranquille' ? <Badge label="Personne ne reste derrière" color={C.khaki} /> : null}
          </Row>
        ) : <Row style={{ gap: 6 }}>
          {o.distance_m ? <Badge label={`${km(o.distance_m, 0)} km`} /> : null}
          <Badge label={PACE[o.pace]} />
          {o.audience && o.audience !== 'tous' ? <Badge label={AUDIENCE[o.audience]} color={C.accent} /> : null}
          {o.family ? <Badge label="Familles et poussettes bienvenues" color={C.khaki} /> : null}
          {o.pace === 'tranquille' ? <Badge label="Personne ne reste derrière" color={C.khaki} /> : null}
        </Row>}
        {o.notes && !compact ? <Serif size={17}>« {o.notes} »</Serif> : null}
        <P dim>
          {o.yes.length === 0 ? 'Personne pour l\'instant.' : `${o.yes.length} vien${o.yes.length > 1 ? 'nent' : 't'} : ${(compact && o.yes.length > 4 ? o.yes.slice(0, 3) : o.yes).map((y) => y.pseudo).join(', ')}${compact && o.yes.length > 4 ? ` et ${o.yes.length - 3} autres` : ''}`}
          {o.no_count ? `. ${o.no_count} pas cette fois.` : ''}
        </P>
        {/* répondre : en bas de la carte, à portée de pouce ; la réponse choisie est pleine */}
        {/* retour Max 01/12 : une fois répondu, on ne voit plus que l'action utile (annuler ou changer d'avis) */}
        {o.my_answer === 'oui' ? (
          <View style={s.answered}>
            <Badge label="Tu viens" color={C.khaki} />
            <Button label="Annuler" variant="ghost" small onPress={() => answer('non')} />
          </View>
        ) : o.my_answer === 'non' ? (
          <View style={s.answered}>
            <Badge label="Pas cette fois" />
            <Button label="J'ai changé d'avis, je viens" color={C.accent} small onPress={() => answer('oui')} />
          </View>
        ) : (
          <View style={s.two}>
            <Button label="Pas cette fois" variant="ghost" style={{ flex: 1 }} onPress={() => answer('non')} />
            <Button label="Je viens" color={C.accent} style={{ flex: 1 }} onPress={() => answer('oui')} />
          </View>
        )}
        {err ? <ErrorText>{err}</ErrorText> : null}
        {captain ? <Button label="Annuler la sortie" confirm="Annuler ?" small variant="ghost" color={C.danger} style={{ alignSelf: 'flex-start' }}
          onPress={async () => { await rpc('cancel_outing', { p_outing_id: o.id }); reload(); }} /> : null}
      </View>
    </View>
  );
}

function OutingForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState('10:30');
  const [place, setPlace] = useState('');
  const [city, setCity] = useState('');
  const [dist, setDist] = useState<number | null>(5000);
  const [pace, setPace] = useState<Outing['pace']>('tranquille');
  const [family, setFamily] = useState(false);
  const [audience, setAudience] = useState<'tous' | 'debutants' | 'femmes'>('tous');
  const [notes, setNotes] = useState('');
  const [guests, setGuests] = useState(false);
  const days = Array.from({ length: 10 }, (_, i) => i + 1);
  const startsAt = () => {
    const [h, m] = hour.split(':').map(Number);
    return new Date(new Date(parisMidnightIn(day)).getTime() + (h * 60 + m) * 60000).toISOString();
  };

  return (
    <View style={s.form}>
      <Text style={s.formTitle}>Proposer une sortie</Text>
      <Input label="Le nom de la sortie" value={title} onChangeText={setTitle} placeholder="Footing du samedi matin" maxLength={80} />
      <P dim style={{ marginBottom: 6 }}>Quel jour ?</P>
      <Row style={{ marginBottom: 12 }}>
        {days.map((d) => <Chip key={d} label={new Date(parisMidnightIn(d)).toLocaleDateString('fr-FR', { timeZone: tz, weekday: 'short', day: 'numeric' })} active={day === d} onPress={() => setDay(d)} />)}
      </Row>
      <P dim style={{ marginBottom: 6 }}>À quelle heure ?</P>
      <Row style={{ marginBottom: 12 }}>
        {HOURS.map((h) => <Chip key={h} label={h} active={hour === h} onPress={() => setHour(h)} />)}
      </Row>
      <Input label="Point de rendez-vous" value={place} onChangeText={setPlace} placeholder="Entrée du parc, devant la fontaine" maxLength={120} />
      <P dim style={{ marginTop: -6, marginBottom: 12 }}>Un lieu public et facile à trouver, de préférence de jour : tout le monde se sent plus à l'aise.</P>
      <Input label="Ville" value={city} onChangeText={setCity} placeholder="Paris" maxLength={60} />
      <P dim style={{ marginBottom: 6 }}>Distance</P>
      <Row style={{ marginBottom: 12 }}>
        {DISTANCES.map((d) => <Chip key={d} label={`${d / 1000} km`} active={dist === d} onPress={() => setDist(d)} />)}
        <Chip label="On verra" active={dist === null} onPress={() => setDist(null)} />
      </Row>
      <P dim style={{ marginBottom: 6 }}>Allure</P>
      <Row style={{ marginBottom: 12 }}>
        {(Object.keys(PACE) as Outing['pace'][]).map((p) => <Chip key={p} label={PACE[p]} active={pace === p} onPress={() => setPace(p)} />)}
      </Row>
      <P dim style={{ marginBottom: 6 }}>Pour qui ?</P>
      <Row style={{ marginBottom: 12 }}>
        {(Object.keys(AUDIENCE) as (keyof typeof AUDIENCE)[]).map((k) => <Chip key={k} label={AUDIENCE[k]} active={audience === k} onPress={() => setAudience(k)} />)}
      </Row>
      <Row style={{ marginBottom: 12 }}>
        <Chip label={family ? 'Familles bienvenues ✓' : 'Ouverte aux familles et poussettes ?'} active={family} onPress={() => setFamily(!family)} />
      </Row>
      <Row style={{ marginBottom: 12 }}>
        <Chip label={guests ? 'Ouverte aux coureurs de passage ✓' : 'Ouvrir aux coureurs de passage ?'} active={guests} onPress={() => setGuests(!guests)} />
      </Row>
      {guests ? <P dim style={{ marginTop: -6, marginBottom: 12 }}>Les coureurs en déplacement dans ta ville la verront et pourront venir, sans entrer dans le club.</P> : null}
      <Input label="Un mot (facultatif)" value={notes} onChangeText={setNotes} placeholder="On finit par un café, débutants bienvenus" maxLength={500} multiline />
      <View style={s.two}>
        <Button label="Fermer" variant="ghost" style={{ flex: 1 }} onPress={onClose} />
        <Button label="Proposer" color={C.accent} style={{ flex: 1 }} disabled={title.trim().length < 3 || place.trim().length < 2}
          onPress={async () => {
            const id = await rpc<string>('create_outing', {
              p_title: title.trim(), p_starts_at: startsAt(), p_meeting_place: place.trim(), p_city: city.trim() || null,
              p_distance_m: dist, p_pace: pace, p_family: family, p_notes: notes.trim() || null, p_audience: audience,
            });
            // ouverture aux coureurs de passage (SQL à appliquer) : sans effet tant que la fonction n'existe pas
            if (guests && id) await rpc('set_outing_open', { p_outing_id: id, p_open: true }).catch(() => {});
            onDone();
          }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.panel, borderRadius: R.card, overflow: 'hidden', marginBottom: 14 },
  date: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  day: { fontFamily: F.display, fontWeight: '900', fontSize: FS.btn, color: C.cream, letterSpacing: 0.4, ...wide(115) },
  hour: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.cream, ...wide(120) },
  title: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.text, ...wide(115) },
  two: { flexDirection: 'row', gap: 10, marginTop: 6 },
  answered: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6 },
  mineRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 10, minHeight: 56 },
  past: { borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 10 },
  pastTitle: { fontFamily: F.body, fontWeight: '800', fontSize: FS.md, color: C.text },
  kicker: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, color: C.dim, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  goal: { padding: 16, gap: 6 },
  gBar: { height: 10, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden', marginVertical: 4 },
  gFill: { height: 10, borderRadius: R.pill, backgroundColor: C.accent },
  form: { backgroundColor: C.panel, borderRadius: R.card, padding: 16, marginBottom: 18 },
  formTitle: { fontFamily: F.display, fontWeight: '900', fontSize: FS.lg, color: C.text, marginBottom: 12, ...wide(115) },
});

/** Accueil : la prochaine sortie du club, en un coup d'œil, avec le bouton pour répondre */
export function NextOuting() {
  const { data, reload } = useLoad(() => rpc<Outing[]>('my_club_outings'));
  const next = (data ?? []).filter((o) => o.upcoming && o.status === 'prevue').sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  if (!next) return null;
  return (
    <View style={{ marginBottom: 6 }}>
      <H2 style={{ marginTop: 0, marginBottom: 4 }}>Prochaine sortie du club</H2>
      <P dim style={{ marginBottom: 10 }}>Pour courir ensemble en vrai, à ton rythme. Les détails sont dans l'onglet Actu du club.</P>
      <OutingCard o={next} captain={false} reload={reload} compact />
    </View>
  );
}

/** Accueil : les sorties où j'ai dit « Je viens », sauf la toute prochaine (déjà montrée en grand) */
export function MyNextOutings() {
  const { data } = useLoad(() => rpc<Outing[]>('my_club_outings'));
  const up = (data ?? []).filter((o) => o.upcoming && o.status === 'prevue').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const mine = up.filter((o) => o.my_answer === 'oui' && o.id !== up[0]?.id);
  if (mine.length === 0) return null;
  return (
    <View style={{ marginBottom: 8 }}>
      <H2>Mes prochaines sorties</H2>
      {mine.map((o) => (
        <Pressable key={o.id} accessibilityRole="button" onPress={() => router.navigate('/secte?onglet=actu' as never)} style={s.mineRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.pastTitle}>{o.title}</Text>
            <P dim>{dayLabel(o.starts_at)}, {hourLabel(o.starts_at)}, {o.meeting_place}</P>
          </View>
          <Badge label="Tu viens" color={C.khaki} />
        </Pressable>
      ))}
    </View>
  );
}

type GuestOuting = { id: string; title: string; starts_at: string; meeting_place: string; city: string | null; distance_m: number | null;
  pace: Outing['pace']; club_id: string; club_name: string; yes_count: number; i_come: boolean };

/** En déplacement : les sorties que les clubs de la ville ouvrent aux coureurs de passage */
export function CityOutings({ city }: { city: string }) {
  const { data, error, reload } = useLoad(() => rpc<GuestOuting[]>('city_outings', { p_city: city }), [city]);
  const [err, setErr] = useState<string | null>(null);
  if (error) return null; // fonction pas encore appliquée
  return (
    <View style={{ marginTop: 22 }}>
      <H2 style={{ marginTop: 0 }}>Sorties ouvertes à {city}</H2>
      <P dim style={{ marginBottom: 10 }}>Des clubs du coin accueillent les coureurs de passage. Viens courir avec eux, sans changer de club.</P>
      {data && data.length === 0 ? <Empty>Pas de sortie ouverte à {city} pour l'instant.</Empty> : null}
      {(data ?? []).map((o) => (
        <View key={o.id} style={s.card}>
          <View style={s.date}>
            <Text style={s.day}>{dayLabel(o.starts_at).toUpperCase()}</Text>
            <Text style={s.hour}>{hourLabel(o.starts_at)}</Text>
          </View>
          <View style={{ padding: 16, gap: 8 }}>
            <Text style={s.title}>{o.title}</Text>
            <P>Avec <Text style={{ fontWeight: '800' }} onPress={() => router.push(`/secte/${o.club_id}`)}>{o.club_name}</Text>. Rendez-vous : {o.meeting_place}</P>
            <Row style={{ gap: 6 }}>
              {o.distance_m ? <Badge label={`${km(o.distance_m, 0)} km`} /> : null}
              <Badge label={PACE[o.pace]} />
              <Badge label={`${o.yes_count} inscrit${o.yes_count > 1 ? 's' : ''}`} />
            </Row>
            {o.i_come ? (
              <View style={s.answered}>
                <Badge label="Tu viens" color={C.khaki} />
                <Button label="Annuler" variant="ghost" small onPress={async () => { setErr(null); try { await rpc('answer_guest_outing', { p_outing_id: o.id, p_answer: 'non' }); reload(); } catch (e) { setErr(errMsg(e)); } }} />
              </View>
            ) : (
              <Button label="Je viens" color={C.accent} style={{ alignSelf: 'flex-start' }} onPress={async () => { setErr(null); try { await rpc('answer_guest_outing', { p_outing_id: o.id, p_answer: 'oui' }); reload(); } catch (e) { setErr(errMsg(e)); } }} />
            )}
          </View>
        </View>
      ))}
      {err ? <ErrorText>{err}</ErrorText> : null}
    </View>
  );
}

type Goal = { target_m: number; done_m: number; is_set: boolean; days_left: number };

/** L'objectif commun du mois : une jauge que tout le club remplit ensemble (pas un classement) */
export function ClubGoal({ captain }: { captain: boolean }) {
  const { data, reload } = useLoad(() => rpc<Goal | null>('my_club_goal'));
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState('');
  if (!data) return null;
  const pct = Math.min(100, Math.round((data.done_m / data.target_m) * 100));
  const done = data.done_m >= data.target_m;
  return (
    <View style={s.card}>
      {/* même bandeau orange que les sorties (retour Geoffrey 01/12) */}
      <View style={s.date}>
        <Text style={s.day}>OBJECTIF DU CLUB CE MOIS-CI</Text>
        <Text style={s.hour}>{pct} %</Text>
      </View>
      <View style={s.goal}>
      <Text style={s.title}>{km(data.done_m, 0)} / {km(data.target_m, 0)} km ensemble</Text>
      <View style={s.gBar}><View style={[s.gFill, { width: `${pct}%` }]} /></View>
      <P dim>{done ? 'Objectif atteint, bravo à toute la bande !' : `Encore ${Math.max(0, Math.round(data.target_m / 1000) - Math.round(data.done_m / 1000))} km, il reste ${data.days_left} jour${data.days_left > 1 ? 's' : ''}. Chaque km de chacun compte.`}
        {!data.is_set ? ' (Objectif proposé : 20 km par membre.)' : ''}</P>
      {captain && !edit ? <Button label="Changer l'objectif" small variant="ghost" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => { setVal(String(Math.round(data.target_m / 1000))); setEdit(true); }} /> : null}
      {captain && edit ? (
        <View style={{ marginTop: 8 }}>
          <Input label="Objectif du mois, en km" value={val} onChangeText={(t) => setVal(t.replace(/[^0-9]/g, '').slice(0, 5))} keyboardType="number-pad" />
          <View style={s.two}>
            <Button label="Fermer" variant="ghost" small style={{ flex: 1 }} onPress={() => setEdit(false)} />
            <Button label="Enregistrer" color={C.accent} small style={{ flex: 1 }} onPress={async () => { await rpc('set_club_goal', { p_target_km: Number(val) }); setEdit(false); reload(); }} />
          </View>
        </View>
      ) : null}
      </View>
    </View>
  );
}
