import type { SQLiteDatabase } from 'expo-sqlite';

import {
  CURRENT_SCHEMA_VERSION,
  MIGRATION_V1_SQL,
  runMigrations,
} from '@/db/migrations';

describe('SQLite migrations (T09)', () => {
  it('applies v1 schema when user_version is 0 and is idempotent when called again', async () => {
    let version = 0;
    const executedSql: string[] = [];

    const mockDb = {
      getFirstAsync: jest.fn(async () => ({ user_version: version })),
      withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
        await task();
      }),
      execAsync: jest.fn(async (sql: string) => {
        executedSql.push(sql);
        if (sql.includes(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`)) {
          version = CURRENT_SCHEMA_VERSION;
        }
      }),
    } as unknown as SQLiteDatabase;

    await runMigrations(mockDb);

    expect(version).toBe(1);
    expect(executedSql).toContain(MIGRATION_V1_SQL);
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(1);

    // Calling again should be a no-op
    await runMigrations(mockDb);
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(1);
  });

  it('defines all 6 required tables in MIGRATION_V1_SQL', () => {
    const requiredTables = [
      'user_profile',
      'user_basket_items',
      'ibge_observations',
      'user_price_logs',
      'municipalities_cache',
      'sync_metadata',
    ];
    for (const table of requiredTables) {
      expect(MIGRATION_V1_SQL).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });
});
