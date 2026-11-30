// Health Connect (Android) : lit les séances de course écrites par Strava, Garmin Connect, Samsung Health,
// Google Fit... et les envoie à Supabase via sync_runs. Le serveur dédoublonne (même séance = même id).
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  aggregateRecord, getGrantedPermissions, getSdkStatus, initialize, openHealthConnectSettings,
  readRecords, requestPermission, SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { placeFromPoint } from '../lib/geo';
import { rpc } from '../lib/supabase';
import type { HealthStatus, SyncResult } from './types';
export type { HealthStatus, SyncResult };

export const HEALTH_SUPPORTED = true;

const RUNNING = [56, 57]; // RUNNING, RUNNING_TREADMILL
const PERMS = [
  { accessType: 'read', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'Distance' },
] as const;
const LAST_SYNC = 'kk-health-last-sync';
const RECORDING: Record<number, string> = { 1: 'active', 2: 'automatic', 3: 'manual' };

let ready = false;
async function init(): Promise<boolean> {
  if (ready) return true;
  const status = await getSdkStatus();
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
  ready = await initialize();
  return ready;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'indisponible';
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'mise_a_jour';
  if (!(await init())) return 'indisponible';
  const granted = await getGrantedPermissions();
  const ok = PERMS.every((p) => granted.some((g) => g.recordType === p.recordType && g.accessType === 'read'));
  return ok ? 'pret' : 'a_autoriser';
}

export async function requestHealthAccess(): Promise<boolean> {
  if (!(await init())) return false;
  const granted = await requestPermission([...PERMS]);
  return PERMS.every((p) => granted.some((g) => g.recordType === p.recordType));
}

export async function lastSyncAt(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_SYNC);
}

export function openHealthSettings() {
  openHealthConnectSettings();
}

/** Lit les courses depuis la dernière synchro (marge de 3 jours, 30 jours la première fois) et les envoie */
export async function syncRuns(): Promise<SyncResult> {
  if ((await getHealthStatus()) !== 'pret') throw new Error('Autorise Go Ippo dans Health Connect');
  const last = await lastSyncAt();
  const from = new Date(last ? Date.parse(last) - 3 * 86400000 : Date.now() - 30 * 86400000);
  const to = new Date();

  const sessions: any[] = [];
  let pageToken: string | undefined;
  do {
    const res = await readRecords('ExerciseSession', {
      timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() },
      pageToken,
    });
    sessions.push(...res.records);
    pageToken = res.pageToken || undefined;
  } while (pageToken);

  const runs = [];
  for (const s of sessions.filter((x) => RUNNING.includes(x.exerciseType))) {
    const origin: string | undefined = s.metadata?.dataOrigin;
    let distance = 0;
    try {
      const agg = await aggregateRecord({
        recordType: 'Distance',
        timeRangeFilter: { operator: 'between', startTime: s.startTime, endTime: s.endTime },
        dataOriginFilter: origin ? [origin] : undefined,
      });
      distance = Math.round(agg.DISTANCE?.inMeters ?? 0);
    } catch { /* pas de distance pour cette séance */ }
    if (distance < 200) continue; // séance sans distance (tapis sans capteur, erreur)

    let place: { city: string; district: string } | null = null;
    const start = s.exerciseRoute?.route?.[0];
    if (start) place = await placeFromPoint(start.latitude, start.longitude);

    runs.push({
      source: 'health_connect',
      external_id: s.metadata?.id ?? `${origin}-${s.startTime}`,
      data_origin: origin ?? null,
      recording_method: RECORDING[s.metadata?.recordingMethod ?? 0] ?? 'unknown',
      started_at: s.startTime,
      ended_at: s.endTime,
      duration_s: Math.round((Date.parse(s.endTime) - Date.parse(s.startTime)) / 1000),
      distance_m: distance,
      city: place?.city ?? null,
      district: place?.district ?? null,
      start_lat: start?.latitude ?? null,
      start_lng: start?.longitude ?? null,
    });
  }

  let result = { inserted: 0, skipped: 0 };
  if (runs.length > 0) result = await rpc<{ inserted: number; skipped: number }>('sync_runs', { p_runs: runs });
  await AsyncStorage.setItem(LAST_SYNC, to.toISOString());
  return { ...result, read: runs.length };
}
