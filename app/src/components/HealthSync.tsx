import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { getHealthStatus, HEALTH_SUPPORTED, lastSyncAt, openHealthSettings, requestHealthAccess, syncRuns, type HealthStatus } from '../health';
import { dateTime } from '../lib/format';
import { errMsg } from '../lib/supabase';
import { C, R } from '../lib/theme';
import { Button, ErrorText, KhakiPanel, Mono, P, Row, Serif } from './ui';

/** Synchro automatique (Android) : à l'ouverture et à chaque retour dans l'app, 5 min mini entre deux */
export function useHealthAutoSync(enabled: boolean, onSynced?: () => void) {
  const lastRun = useRef(0);
  useEffect(() => {
    if (!HEALTH_SUPPORTED || !enabled) return;
    const run = async () => {
      if (Date.now() - lastRun.current < 5 * 60 * 1000) return;
      lastRun.current = Date.now();
      try {
        if ((await getHealthStatus()) !== 'pret') return;
        const r = await syncRuns();
        if (r.inserted > 0) onSynced?.();
      } catch { /* silencieux : le bouton manuel affiche l'erreur */ }
    };
    run();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') run(); });
    return () => sub.remove();
  }, [enabled, onSynced]);
}

const LABEL: Record<HealthStatus, string> = {
  indisponible: 'HEALTH CONNECT ABSENT',
  mise_a_jour: 'HEALTH CONNECT À METTRE À JOUR',
  a_autoriser: 'À CONNECTER',
  pret: '● SYNCHRO AUTOMATIQUE ACTIVE',
};

/** Carte de synchro : connecter, synchroniser, état */
export function HealthCard({ onSynced }: { onSynced?: () => void }) {
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try { setStatus(await getHealthStatus()); setLast(await lastSyncAt()); } catch (e) { setErr(errMsg(e)); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  if (!HEALTH_SUPPORTED) return null;

  async function sync() {
    setErr(null); setMsg(null);
    const r = await syncRuns();
    setMsg(r.read === 0 ? 'Aucune course trouvée dans Health Connect.' : `${r.read} course${r.read > 1 ? 's' : ''} lue${r.read > 1 ? 's' : ''}, ${r.inserted} nouvelle${r.inserted > 1 ? 's' : ''}.`);
    await refresh();
    onSynced?.();
  }

  // Bloc kaki de la DA Piste : état en capitales, phrase en serif, explications claires
  const dim = { color: C.dimOnDark };
  return (
    <KhakiPanel>
      <Row style={{ gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: R.sq, backgroundColor: status === 'pret' ? C.ok : C.accent }} />
        <Mono style={{ color: C.cream, fontWeight: '800' }}>{status ? LABEL[status].replace('● ', '') : 'VÉRIFICATION…'}</Mono>
      </Row>
      {status === 'a_autoriser' ? (
        <>
          <Serif size={28} color={C.cream}>Tu cours, on s'occupe du reste.</Serif>
          <P style={dim}>Lance ta course avec ton appli habituelle (Strava, Garmin Connect, Samsung Health…). Elle l'envoie à Health Connect, Go Ippo la récupère.</P>
          <Button label="Connecter Health Connect" color={C.accent} onPress={async () => { await requestHealthAccess(); await refresh(); }} />
        </>
      ) : null}
      {status === 'indisponible' || status === 'mise_a_jour' ? (
        <P style={dim}>Installe ou mets à jour « Health Connect » depuis le Play Store (déjà intégré à partir d'Android 14).</P>
      ) : null}
      {status === 'pret' ? (
        <>
          <Serif size={28} color={C.cream}>Tu cours, on s'occupe du reste.</Serif>
          <P style={dim}>Strava, Garmin ou Samsung Health : tes runs arrivent seuls via Health Connect. Dernière synchro : {last ? dateTime(last) : 'jamais'}.</P>
          <Row>
            <Button label="Synchroniser" small color={C.cream} onPress={sync} />
            <Button label="Réglages" small variant="ghost" color={C.cream} onPress={openHealthSettings} />
          </Row>
        </>
      ) : null}
      {msg ? <Mono style={{ color: C.cream }}>{msg}</Mono> : null}
      {err ? <ErrorText>{err}</ErrorText> : null}
    </KhakiPanel>
  );
}
