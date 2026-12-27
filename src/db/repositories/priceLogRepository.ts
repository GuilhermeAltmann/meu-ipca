import { getDatabase } from '@/db/client';
import type { UserPriceLog } from '@/types/domain';
import { isValidPeriod } from '@/utils/periods';

interface UserPriceLogRow {
  id: string;
  basket_item_id: string;
  period: string;
  price_brl: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpsertPriceLogInput {
  basketItemId: string;
  period: string;
  priceBrl: number;
  note?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

function mapRowToUserPriceLog(row: UserPriceLogRow): UserPriceLog {
  return {
    id: row.id,
    basketItemId: row.basket_item_id,
    period: row.period,
    priceBrl: row.price_brl,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertValidPriceLogInput(input: UpsertPriceLogInput): void {
  if (!isValidPeriod(input.period)) {
    throw new Error(`Invalid YYYYMM period for price log: "${input.period}"`);
  }
  if (!Number.isFinite(input.priceBrl) || input.priceBrl <= 0) {
    throw new Error(
      `Price log value must be a finite number > 0 (got ${String(input.priceBrl)})`,
    );
  }
}

export async function getAllPriceLogs(): Promise<UserPriceLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<UserPriceLogRow>(
    'SELECT * FROM user_price_logs ORDER BY period DESC, basket_item_id ASC;',
  );
  return rows.map(mapRowToUserPriceLog);
}

export async function getPriceLogsForItem(
  basketItemId: string,
): Promise<UserPriceLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<UserPriceLogRow>(
    `SELECT * FROM user_price_logs
     WHERE basket_item_id = ?
     ORDER BY period DESC;`,
    basketItemId,
  );
  return rows.map(mapRowToUserPriceLog);
}

export async function getPriceLogsByPeriods(
  periods: readonly string[],
): Promise<UserPriceLog[]> {
  if (periods.length === 0) {
    return [];
  }

  const db = await getDatabase();
  const placeholders = periods.map(() => '?').join(', ');
  const rows = await db.getAllAsync<UserPriceLogRow>(
    `SELECT * FROM user_price_logs
     WHERE period IN (${placeholders})
     ORDER BY period DESC;`,
    ...periods,
  );
  return rows.map(mapRowToUserPriceLog);
}

export async function upsertPriceLog(
  input: UpsertPriceLogInput,
): Promise<UserPriceLog> {
  assertValidPriceLogInput(input);

  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = `${input.basketItemId}_${input.period}`;
  const note = input.note?.trim() ? input.note.trim() : null;
  const createdAt = input.createdAt ?? now;
  const updatedAt = input.updatedAt ?? now;

  await db.runAsync(
    `INSERT INTO user_price_logs (
      id,
      basket_item_id,
      period,
      price_brl,
      note,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(basket_item_id, period) DO UPDATE SET
      price_brl = excluded.price_brl,
      note = excluded.note,
      updated_at = excluded.updated_at;`,
    id,
    input.basketItemId,
    input.period,
    input.priceBrl,
    note,
    createdAt,
    updatedAt,
  );

  const saved = await db.getFirstAsync<UserPriceLogRow>(
    'SELECT * FROM user_price_logs WHERE basket_item_id = ? AND period = ?;',
    input.basketItemId,
    input.period,
  );

  if (!saved) {
    throw new Error(`Failed to persist price log "${id}"`);
  }

  return mapRowToUserPriceLog(saved);
}

export async function upsertPriceLogs(
  logs: readonly UpsertPriceLogInput[],
): Promise<void> {
  if (logs.length === 0) {
    return;
  }

  for (const log of logs) {
    assertValidPriceLogInput(log);
  }

  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const log of logs) {
      const id = `${log.basketItemId}_${log.period}`;
      const note = log.note?.trim() ? log.note.trim() : null;
      const createdAt = log.createdAt ?? now;
      const updatedAt = log.updatedAt ?? now;

      await db.runAsync(
        `INSERT INTO user_price_logs (
          id,
          basket_item_id,
          period,
          price_brl,
          note,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(basket_item_id, period) DO UPDATE SET
          price_brl = excluded.price_brl,
          note = excluded.note,
          updated_at = excluded.updated_at;`,
        id,
        log.basketItemId,
        log.period,
        log.priceBrl,
        note,
        createdAt,
        updatedAt,
      );
    }
  });
}

export async function deletePriceLog(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM user_price_logs WHERE id = ?;', id);
}
