import { useCallback, useEffect, useState } from 'react';
import type { TeamScore } from '../components/Scoreboard';
import { rpc, supabase } from './supabase';

export type Challenge = {
  id: string;
  name: string;
  mode: 'ouverte' | 'battle_royale' | 'mission_divine';
  secte_id: string | null;
  team_size: number;
  nb_teams: number;
  duration_days: number;
  starts_at: string;
  ends_at: string;
  status: 'inscriptions' | 'en_cours' | 'termine' | 'annule';
  created_by: string | null;
};

export type Team = { id: string; challenge_id: string; secte_id: string | null; name: string; color: string };

export type MyChallenge = { challenge: Challenge; team: Team | null; players: number; places: number };

/** Petit hook générique : charge, recharge, erreur */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    try { setError(null); setData(await fn()); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

export async function getMyChallenges() {
  return rpc<MyChallenge[]>('get_my_challenges');
}

export async function getTeamScores(challengeIds: string[]): Promise<TeamScore[]> {
  if (challengeIds.length === 0) return [];
  const { data, error } = await supabase.from('team_scores').select('*').in('challenge_id', challengeIds);
  if (error) throw new Error(error.message);
  return data as TeamScore[];
}

/** Rechargement automatique quand un run arrive (temps réel) */
export function useRunsRealtime(onChange: () => void) {
  useEffect(() => {
    const ch = supabase
      .channel(`runs-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'runs' }, () => onChange())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [onChange]);
}
