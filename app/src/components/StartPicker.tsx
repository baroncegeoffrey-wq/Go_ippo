import { useState } from 'react';
import { Chip, P, Row } from './ui';
import { nextMondayParis, parisMidnightIn } from '../lib/format';

/** Choix de la date de départ par raccourcis (pas de calendrier natif sur le web) */
export function startOptions() {
  return [
    { key: '1h', label: 'Dans 1 h', iso: () => new Date(Date.now() + 3600_000).toISOString() },
    { key: 'demain', label: 'Demain 00:00', iso: () => parisMidnightIn(1) },
    { key: 'apres', label: 'Après-demain', iso: () => parisMidnightIn(2) },
    { key: 'lundi', label: 'Lundi 00:00', iso: () => nextMondayParis() },
    { key: 'j7', label: 'Dans 7 jours', iso: () => parisMidnightIn(7) },
  ];
}

export function StartPicker({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  return (
    <>
      <P dim style={{ marginBottom: 6 }}>Départ</P>
      <Row style={{ marginBottom: 14 }}>
        {startOptions().map((o) => <Chip key={o.key} label={o.label} active={value === o.key} onPress={() => onChange(o.key)} />)}
      </Row>
    </>
  );
}

export function useStart() {
  const [start, setStart] = useState('demain');
  const iso = () => startOptions().find((o) => o.key === start)!.iso();
  return { start, setStart, iso };
}
