import { getDatabase } from '@/db/client';
import type { Municipality } from '@/types/domain';
import { normalizeSearchText } from '@/utils/formatters';

interface MunicipalityRow {
  ibge_code: string;
  uf_sigla: string;
  name: string;
  name_normalized: string;
  fetched_at: string;
}

export interface SaveMunicipalityItem {
  ibgeCode: string;
  name: string;
}

function mapRowToMunicipality(row: MunicipalityRow): Municipality {
  return {
    ibgeCode: row.ibge_code,
    ufSigla: row.uf_sigla,
    name: row.name,
    nameNormalized: row.name_normalized,
    fetchedAt: row.fetched_at,
  };
}

export async function getMunicipalitiesByUf(
  ufSigla: string,
): Promise<Municipality[]> {
  const db = await getDatabase();
  const uf = ufSigla.trim().toUpperCase();
  const rows = await db.getAllAsync<MunicipalityRow>(
    `SELECT ibge_code, uf_sigla, name, name_normalized, fetched_at
     FROM municipalities_cache
     WHERE uf_sigla = ?
     ORDER BY name_normalized ASC;`,
    uf,
  );
  return rows.map(mapRowToMunicipality);
}

export async function saveMunicipalitiesForUf(
  ufSigla: string,
  items: readonly SaveMunicipalityItem[],
): Promise<void> {
  if (items.length === 0) {
    return;
  }

  const db = await getDatabase();
  const uf = ufSigla.trim().toUpperCase();
  const fetchedAt = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync(
        `INSERT OR REPLACE INTO municipalities_cache (
          ibge_code,
          uf_sigla,
          name,
          name_normalized,
          fetched_at
        ) VALUES (?, ?, ?, ?, ?);`,
        item.ibgeCode,
        uf,
        item.name,
        normalizeSearchText(item.name),
        fetchedAt,
      );
    }
  });
}

export async function searchMunicipalitiesByUf(
  ufSigla: string,
  query: string,
): Promise<Municipality[]> {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) {
    return getMunicipalitiesByUf(ufSigla);
  }

  const db = await getDatabase();
  const uf = ufSigla.trim().toUpperCase();
  const rows = await db.getAllAsync<MunicipalityRow>(
    `SELECT ibge_code, uf_sigla, name, name_normalized, fetched_at
     FROM municipalities_cache
     WHERE uf_sigla = ? AND name_normalized LIKE ?
     ORDER BY name_normalized ASC;`,
    uf,
    `%${normalizedQuery}%`,
  );
  return rows.map(mapRowToMunicipality);
}
