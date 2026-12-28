import { OFFLINE_FALLBACK_CITIES_BY_UF } from '@/data/brazilStates';
import { IPCA_GENERAL_CODE } from '@/data/ipcaGroups';
import {
  getIbgeObservations,
  getLatestAvailableCachedPeriod,
  saveIbgeObservations,
} from '@/db/repositories/ibgeCacheRepository';
import {
  getMunicipalitiesByUf,
  saveMunicipalitiesForUf,
} from '@/db/repositories/municipalityRepository';
import {
  getSyncMetadata,
  upsertSyncMetadata,
} from '@/db/repositories/syncRepository';
import {
  IbgeApiError,
  fetchIpcaMonthlyVariations,
  fetchIpcaOfficialSummary,
  fetchMunicipalitiesByUf,
} from '@/services/ibgeApi';
import type {
  BasketItem,
  IbgeLocalityLevel,
  Municipality,
  UserProfile,
} from '@/types/domain';
import { normalizeSearchText } from '@/utils/formatters';

export const SYNC_TTL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_SYNC_MONTHS = 13;

export interface SyncIpcaOptions {
  force?: boolean;
  months?: number;
}

export interface SyncIpcaResult {
  synced: boolean;
  latestPeriod: string | null;
  fromCache: boolean;
  error?: string;
}

export interface EnsureMunicipalitiesResult {
  cities: Municipality[];
  fromCache: boolean;
  usedOfflineFallback: boolean;
}

export function buildLocalitySyncKey(
  level: IbgeLocalityLevel,
  code: string,
): string {
  return `ibge_7060_${level}_${code}`;
}

export function buildLocalityQueryParam(
  level: IbgeLocalityLevel,
  code: string,
): string {
  return level === 'N1' ? 'N1[all]' : `${level}[${code}]`;
}

function isWithinTtl(lastSyncedAt: string, nowMs: number): boolean {
  const syncedMs = Date.parse(lastSyncedAt);
  if (!Number.isFinite(syncedMs)) {
    return false;
  }
  return nowMs - syncedMs < SYNC_TTL_MS;
}

function extractActiveC315Codes(activeItems: readonly BasketItem[]): string[] {
  const codes = new Set<string>([IPCA_GENERAL_CODE]);
  for (const item of activeItems) {
    if (item.isActive && !item.isCustom && item.ibgeCode) {
      codes.add(item.ibgeCode);
    }
  }
  return Array.from(codes);
}

function formatFriendlySyncError(error: unknown): string {
  if (error instanceof IbgeApiError) {
    if (error.isTimeout) {
      return 'O IBGE demorou para responder. Exibindo últimos dados salvos.';
    }
    if (error.status !== undefined) {
      return `Serviço do IBGE indisponível no momento (HTTP ${error.status}). Exibindo dados em cache.`;
    }
    return 'Sem conexão com o IBGE. Exibindo últimos dados salvos.';
  }
  return 'Não foi possível atualizar os dados do IBGE agora. Exibindo dados em cache.';
}

export async function syncIpcaDataForProfile(
  profile: UserProfile,
  activeItems: readonly BasketItem[],
  options?: SyncIpcaOptions,
): Promise<SyncIpcaResult> {
  const force = options?.force ?? false;
  const months = options?.months ?? DEFAULT_SYNC_MONTHS;

  const { ibgeLocalityLevel: level, ibgeLocalityCode: code } = profile;
  const syncKey = buildLocalitySyncKey(level, code);
  const localityParam = buildLocalityQueryParam(level, code);
  const requiredC315Codes = extractActiveC315Codes(activeItems);

  const cachedLatestPeriod = await getLatestAvailableCachedPeriod(level, code);

  if (!force && cachedLatestPeriod) {
    const meta = await getSyncMetadata(syncKey);
    if (
      meta &&
      meta.status === 'success' &&
      isWithinTtl(meta.lastSyncedAt, Date.now())
    ) {
      const cachedAtLatest = await getIbgeObservations({
        localityLevel: level,
        localityCode: code,
        variableId: '63',
        periods: [cachedLatestPeriod],
        c315Codes: requiredC315Codes,
      });

      const cachedCodes = new Set(cachedAtLatest.map((obs) => obs.c315Code));
      const allCodesCached = requiredC315Codes.every((c) => cachedCodes.has(c));

      if (allCodesCached) {
        return {
          synced: false,
          latestPeriod: cachedLatestPeriod,
          fromCache: true,
        };
      }
    }
  }

  const periodsParam = `-${months}`;

  try {
    const [monthlyObs, summaryObs] = await Promise.all([
      fetchIpcaMonthlyVariations({
        localityParam,
        c315Codes: requiredC315Codes,
        periodsParam,
      }),
      fetchIpcaOfficialSummary({
        localityParam,
        periodsParam,
      }),
    ]);

    const combined = [...monthlyObs, ...summaryObs];
    await saveIbgeObservations(combined);

    let latestPeriod = cachedLatestPeriod;
    for (const obs of monthlyObs) {
      if (
        obs.variableId === '63' &&
        (latestPeriod === null || obs.period > latestPeriod)
      ) {
        latestPeriod = obs.period;
      }
    }

    await upsertSyncMetadata({
      syncKey,
      lastSyncedAt: new Date().toISOString(),
      latestPeriod,
      status: 'success',
      errorMessage: null,
    });

    return {
      synced: true,
      latestPeriod,
      fromCache: false,
    };
  } catch (error) {
    const friendlyError = formatFriendlySyncError(error);

    await upsertSyncMetadata({
      syncKey,
      lastSyncedAt: new Date().toISOString(),
      latestPeriod: cachedLatestPeriod,
      status: 'error',
      errorMessage: friendlyError,
    });

    return {
      synced: false,
      latestPeriod: cachedLatestPeriod,
      fromCache: true,
      error: friendlyError,
    };
  }
}

export async function ensureMunicipalitiesForUf(
  ufSigla: string,
): Promise<EnsureMunicipalitiesResult> {
  const uf = ufSigla.trim().toUpperCase();
  const cached = await getMunicipalitiesByUf(uf);

  if (cached.length > 0) {
    return {
      cities: cached,
      fromCache: true,
      usedOfflineFallback: false,
    };
  }

  try {
    const remote = await fetchMunicipalitiesByUf(uf);
    if (remote.length > 0) {
      await saveMunicipalitiesForUf(uf, remote);
      const fetchedAt = new Date().toISOString();
      const cities: Municipality[] = remote.map((item) => ({
        ibgeCode: item.ibgeCode,
        ufSigla: uf,
        name: item.name,
        nameNormalized: normalizeSearchText(item.name),
        fetchedAt,
      }));
      return {
        cities,
        fromCache: false,
        usedOfflineFallback: false,
      };
    }
  } catch {
    // Graceful offline fallback below
  }

  const fallback = OFFLINE_FALLBACK_CITIES_BY_UF[uf] ?? [];
  return {
    cities: [...fallback],
    fromCache: false,
    usedOfflineFallback: true,
  };
}
