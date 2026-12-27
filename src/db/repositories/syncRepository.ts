import { getDatabase } from '@/db/client';
import type { SyncMetadata, SyncStatus } from '@/types/domain';

interface SyncMetadataRow {
  sync_key: string;
  last_synced_at: string;
  latest_period: string | null;
  status: SyncStatus;
  error_message: string | null;
}

function mapRowToSyncMetadata(row: SyncMetadataRow): SyncMetadata {
  return {
    syncKey: row.sync_key,
    lastSyncedAt: row.last_synced_at,
    latestPeriod: row.latest_period,
    status: row.status,
    errorMessage: row.error_message,
  };
}

export async function getSyncMetadata(
  syncKey: string,
): Promise<SyncMetadata | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<SyncMetadataRow>(
    'SELECT * FROM sync_metadata WHERE sync_key = ?;',
    syncKey,
  );
  return row ? mapRowToSyncMetadata(row) : null;
}

export async function upsertSyncMetadata(meta: SyncMetadata): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO sync_metadata (
      sync_key,
      last_synced_at,
      latest_period,
      status,
      error_message
    ) VALUES (?, ?, ?, ?, ?);`,
    meta.syncKey,
    meta.lastSyncedAt,
    meta.latestPeriod,
    meta.status,
    meta.errorMessage,
  );
}

export async function deleteSyncMetadata(syncKey: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_metadata WHERE sync_key = ?;', syncKey);
}

export async function clearSyncMetadata(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_metadata;');
}
