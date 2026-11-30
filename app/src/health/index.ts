// Version web / iOS : pas de Health Connect. Le site garde l'import GPX et la capture.
import type { HealthStatus, SyncResult } from './types';
export type { HealthStatus, SyncResult };

export const HEALTH_SUPPORTED = false;
export async function getHealthStatus(): Promise<HealthStatus> { return 'indisponible'; }
export async function requestHealthAccess(): Promise<boolean> { return false; }
export async function syncRuns(): Promise<SyncResult> { return { inserted: 0, skipped: 0, read: 0 }; }
export async function lastSyncAt(): Promise<string | null> { return null; }
export function openHealthSettings(): void {}
