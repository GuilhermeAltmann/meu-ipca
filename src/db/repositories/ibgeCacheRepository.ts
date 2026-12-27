import { getDatabase } from '@/db/client';
import type {
  IbgeLocalityLevel,
  IbgeObservation,
  IbgeVariableId,
} from '@/types/domain';

interface IbgeObservationRow {
  locality_level: IbgeLocalityLevel;
  locality_code: string;
  c315_code: string;
  variable_id: IbgeVariableId;
  period: string;
  value: number | null;
  fetched_at: string;
}

interface PeriodRow {
  period: string;
}

interface MaxPeriodRow {
  latest_period: string | null;
}

export interface GetIbgeObservationsParams {
  localityLevel: IbgeLocalityLevel;
  localityCode: string;
  variableId: IbgeVariableId;
  periods?: readonly string[];
  c315Codes?: readonly string[];
}

function mapRowToIbgeObservation(row: IbgeObservationRow): IbgeObservation {
  return {
    localityLevel: row.locality_level,
    localityCode: row.locality_code,
    c315Code: row.c315_code,
    variableId: row.variable_id,
    period: row.period,
    value: row.value,
    fetchedAt: row.fetched_at,
  };
}

export async function saveIbgeObservations(
  observations: readonly IbgeObservation[],
): Promise<void> {
  if (observations.length === 0) {
    return;
  }

  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    for (const obs of observations) {
      const safeValue =
        obs.value !== null && Number.isFinite(obs.value) ? obs.value : null;

      await db.runAsync(
        `INSERT OR REPLACE INTO ibge_observations (
          locality_level,
          locality_code,
          c315_code,
          variable_id,
          period,
          value,
          fetched_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
        obs.localityLevel,
        obs.localityCode,
        obs.c315Code,
        obs.variableId,
        obs.period,
        safeValue,
        obs.fetchedAt,
      );
    }
  });
}

export async function getIbgeObservations(
  params: GetIbgeObservationsParams,
): Promise<IbgeObservation[]> {
  const { localityLevel, localityCode, variableId, periods, c315Codes } = params;

  if (periods && periods.length === 0) {
    return [];
  }
  if (c315Codes && c315Codes.length === 0) {
    return [];
  }

  const db = await getDatabase();
  const conditions: string[] = [
    'locality_level = ?',
    'locality_code = ?',
    'variable_id = ?',
  ];
  const args: string[] = [localityLevel, localityCode, variableId];

  if (periods && periods.length > 0) {
    conditions.push(`period IN (${periods.map(() => '?').join(', ')})`);
    args.push(...periods);
  }

  if (c315Codes && c315Codes.length > 0) {
    conditions.push(`c315_code IN (${c315Codes.map(() => '?').join(', ')})`);
    args.push(...c315Codes);
  }

  const rows = await db.getAllAsync<IbgeObservationRow>(
    `SELECT * FROM ibge_observations
     WHERE ${conditions.join(' AND ')}
     ORDER BY period ASC, c315_code ASC;`,
    ...args,
  );

  return rows.map(mapRowToIbgeObservation);
}

export async function getLatestAvailableCachedPeriod(
  localityLevel: IbgeLocalityLevel,
  localityCode: string,
): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<MaxPeriodRow>(
    `SELECT MAX(period) AS latest_period
     FROM ibge_observations
     WHERE locality_level = ? AND locality_code = ? AND variable_id = '63';`,
    localityLevel,
    localityCode,
  );
  return row?.latest_period ?? null;
}

export async function getAvailableCachedPeriods(
  localityLevel: IbgeLocalityLevel,
  localityCode: string,
): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PeriodRow>(
    `SELECT DISTINCT period
     FROM ibge_observations
     WHERE locality_level = ? AND locality_code = ? AND variable_id = '63'
     ORDER BY period ASC;`,
    localityLevel,
    localityCode,
  );
  return rows.map((row) => row.period);
}

export async function clearIbgeCache(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM ibge_observations;');
}
