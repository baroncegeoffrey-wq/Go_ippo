// Tests d'intégration : l'appli parle à la vraie base Supabase, comme le ferait le téléphone,
// et on vérifie que les règles d'accès (RLS + fonctions) tiennent. Rien n'est modifié : les écritures tentées doivent échouer.
// Variables : EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_KEY (sinon lues dans .env.example),
// et pour la partie connectée : TEST_EMAIL, TEST_PASSWORD (compte jury.coureur@killkm.dev).
import { readFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

// Sans variables, on prend l'adresse et la clé publique de .env.example (la même que l'APK).
// La clé « publishable » est faite pour être dans l'appli : ce n'est pas un secret.
const example = Object.fromEntries(readFileSync(new URL('../../.env.example', import.meta.url), 'utf8')
  .split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || example.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY || example.EXPO_PUBLIC_SUPABASE_KEY;
const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;
const client = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

describe.skipIf(!url || !key)('visiteur non connecté', () => {
  const db = () => client();
  // Un refus d'accès doit être un vrai refus de la base (droits), pas une panne réseau qui y ressemblerait
  const denied = (e: { code?: string; message?: string } | null) =>
    !!e && (e.code === '42501' || e.code === 'P0001' || /permission|Non connecté|not allowed/i.test(e.message ?? ''));

  it('ne voit même pas la liste des sectes (réservée aux comptes connectés)', async () => {
    const { error } = await db().from('sectes').select('id').limit(1);
    expect(denied(error)).toBe(true);
  });
  it('ne lit aucun run : depuis le 01/12, la table est fermée aux visiteurs (refus 42501)', async () => {
    const { error } = await db().from('runs').select('id').limit(5);
    expect(denied(error)).toBe(true);
  });
  it('ne lit aucun message', async () => {
    const { data, error } = await db().from('messages').select('id').limit(5);
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });
  it('ne peut pas envoyer de run', async () => {
    const { error } = await db().rpc('sync_runs', { p_runs: [] });
    expect(denied(error)).toBe(true);
  });
  it('ne peut pas lire le classement complet d\'un secteur', async () => {
    const { error } = await db().rpc('zone_full_ranking', { p_city: 'Paris', p_district: null });
    expect(denied(error)).toBe(true);
  });
});

describe.skipIf(!url || !key || !email || !password)('coureur connecté (jury.coureur, sans secte)', () => {
  let db: SupabaseClient;
  let me: string;
  beforeAll(async () => {
    db = client();
    const { data, error } = await db.auth.signInWithPassword({ email: email!, password: password! });
    if (error) throw error;
    me = data.user.id;
  });

  it('lit ses propres runs', async () => {
    const { data, error } = await db.from('runs').select('id, user_id').eq('user_id', me);
    expect(error).toBeNull();
    expect((data ?? []).length).toBeGreaterThan(0);
  });
  it('ne peut pas se donner le rôle admin', async () => {
    await db.from('profiles').update({ role: 'admin' }).eq('id', me);
    const { data } = await db.from('profiles').select('role').eq('id', me).single();
    expect(data?.role).toBe('user');
  });
  it('ne lit ni le point de départ ni la durée des runs (vie privée, 01/12)', async () => {
    const { error } = await db.from('runs').select('start_lat, duration_s').limit(1);
    expect(error?.code).toBe('42501');
  });
  it('ne peut pas écrire un run en direct (seulement par sync_runs)', async () => {
    // un run crédible (5 km en 30 min) : sinon le contrôle de vraisemblance (trigger) refuse avant la RLS
    // et on ne teste plus la règle d'accès (test du 01/12 : P0001 au lieu de 42501)
    const end = Date.now() - 10 * 60000;
    const { error } = await db.from('runs').insert({
      user_id: me, source: 'gpx', external_id: 'triche', started_at: new Date(end - 30 * 60000).toISOString(),
      ended_at: new Date(end).toISOString(), duration_s: 1800, distance_m: 5000,
    });
    expect(error?.code).toBe('42501'); // refus RLS, pas une autre erreur
  });
  it('voit le score d\'une course ouverte terminée sans y avoir couru', async () => {
    const { data: c } = await db.from('challenges').select('id').eq('mode', 'ouverte').eq('status', 'termine').limit(1).single();
    const { data } = await db.from('team_scores').select('total_m').eq('challenge_id', c!.id);
    expect((data ?? []).reduce((s, t) => s + t.total_m, 0)).toBeGreaterThan(0);
  });
  it('ne lit pas les chats d\'une mission divine dont il ne fait pas partie', async () => {
    const { data: c } = await db.from('challenges').select('id').eq('mode', 'mission_divine').limit(1).single();
    const { data: ch } = await db.from('channels').select('id').eq('challenge_id', c!.id);
    expect(ch ?? []).toHaveLength(0);
  });
  it('n\'a pas de chat de secte sans secte', async () => {
    const { data } = await db.rpc('secte_channel');
    expect(data).toBeNull();
  });
});
