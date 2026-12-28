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
import {
  ensureMunicipalitiesForUf,
  syncIpcaDataForProfile,
} from '@/services/syncService';
import type { BasketItem, IbgeObservation, UserProfile } from '@/types/domain';

jest.mock('@/db/repositories/ibgeCacheRepository', () => ({
  getIbgeObservations: jest.fn(),
  getLatestAvailableCachedPeriod: jest.fn(),
  saveIbgeObservations: jest.fn(),
}));
jest.mock('@/db/repositories/municipalityRepository', () => ({
  getMunicipalitiesByUf: jest.fn(),
  saveMunicipalitiesForUf: jest.fn(),
}));
jest.mock('@/db/repositories/syncRepository', () => ({
  getSyncMetadata: jest.fn(),
  upsertSyncMetadata: jest.fn(),
}));
jest.mock('@/services/ibgeApi', () => {
  const actual = jest.requireActual('@/services/ibgeApi');
  return {
    ...actual,
    fetchIpcaMonthlyVariations: jest.fn(),
    fetchIpcaOfficialSummary: jest.fn(),
    fetchMunicipalitiesByUf: jest.fn(),
  };
});

const mockedGetIbgeObservations = jest.mocked(getIbgeObservations);
const mockedGetLatestCachedPeriod = jest.mocked(getLatestAvailableCachedPeriod);
const mockedSaveIbgeObservations = jest.mocked(saveIbgeObservations);
const mockedGetMunicipalitiesByUf = jest.mocked(getMunicipalitiesByUf);
const mockedSaveMunicipalitiesForUf = jest.mocked(saveMunicipalitiesForUf);
const mockedGetSyncMetadata = jest.mocked(getSyncMetadata);
const mockedUpsertSyncMetadata = jest.mocked(upsertSyncMetadata);
const mockedFetchMonthly = jest.mocked(fetchIpcaMonthlyVariations);
const mockedFetchSummary = jest.mocked(fetchIpcaOfficialSummary);
const mockedFetchMunicipalities = jest.mocked(fetchMunicipalitiesByUf);

const SAMPLE_PROFILE: UserProfile = {
  ufSigla: 'SP',
  ufNome: 'São Paulo',
  cityIbgeCode: '3550308',
  cityName: 'São Paulo',
  ibgeLocalityLevel: 'N7',
  ibgeLocalityCode: '3501',
  ibgeLocalityLabel: 'RM São Paulo - SP',
  ibgeMatchType: 'exact',
  preferNationalFallback: false,
  weightMode: 'currency',
  onboardingCompleted: true,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const SAMPLE_ITEMS: BasketItem[] = [
  {
    id: 'arroz',
    catalogItemId: 'arroz',
    ibgeCode: '7173',
    displayName: 'Arroz',
    groupId: 1,
    unitLabel: 'Pacote 5 kg',
    isCustom: false,
    isActive: true,
    monthlySpendBrl: 60,
    importanceLevel: 2,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

describe('syncService (T15)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches from IBGE, persists observations, and updates sync metadata when online', async () => {
    mockedGetLatestCachedPeriod.mockResolvedValue(null);
    const monthlyObs: IbgeObservation[] = [
      {
        localityLevel: 'N7',
        localityCode: '3501',
        c315Code: '7169',
        variableId: '63',
        period: '202611',
        value: 0.22,
        fetchedAt: '2026-12-27T00:00:00.000Z',
      },
      {
        localityLevel: 'N7',
        localityCode: '3501',
        c315Code: '7173',
        variableId: '63',
        period: '202611',
        value: 1.5,
        fetchedAt: '2026-12-27T00:00:00.000Z',
      },
    ];
    mockedFetchMonthly.mockResolvedValue(monthlyObs);
    mockedFetchSummary.mockResolvedValue([]);

    const result = await syncIpcaDataForProfile(SAMPLE_PROFILE, SAMPLE_ITEMS);

    expect(result).toEqual({
      synced: true,
      latestPeriod: '202611',
      fromCache: false,
    });
    expect(mockedSaveIbgeObservations).toHaveBeenCalledWith(monthlyObs);
    expect(mockedUpsertSyncMetadata).toHaveBeenCalledWith(
      expect.objectContaining({
        syncKey: 'ibge_7060_N7_3501',
        latestPeriod: '202611',
        status: 'success',
      }),
    );
  });

  it('skips network call when within 24h TTL and all active c315 codes are cached', async () => {
    mockedGetLatestCachedPeriod.mockResolvedValue('202611');
    mockedGetSyncMetadata.mockResolvedValue({
      syncKey: 'ibge_7060_N7_3501',
      lastSyncedAt: new Date().toISOString(),
      latestPeriod: '202611',
      status: 'success',
      errorMessage: null,
    });
    mockedGetIbgeObservations.mockResolvedValue([
      {
        localityLevel: 'N7',
        localityCode: '3501',
        c315Code: '7169',
        variableId: '63',
        period: '202611',
        value: 0.22,
        fetchedAt: '2026-12-27T00:00:00.000Z',
      },
      {
        localityLevel: 'N7',
        localityCode: '3501',
        c315Code: '7173',
        variableId: '63',
        period: '202611',
        value: 1.5,
        fetchedAt: '2026-12-27T00:00:00.000Z',
      },
    ]);

    const result = await syncIpcaDataForProfile(SAMPLE_PROFILE, SAMPLE_ITEMS);

    expect(result).toEqual({
      synced: false,
      latestPeriod: '202611',
      fromCache: true,
    });
    expect(mockedFetchMonthly).not.toHaveBeenCalled();
    expect(mockedFetchSummary).not.toHaveBeenCalled();
  });

  it('bypasses TTL when force=true and handles offline errors gracefully without throwing', async () => {
    mockedGetLatestCachedPeriod.mockResolvedValue('202610');
    mockedFetchMonthly.mockRejectedValue(
      new IbgeApiError('Tempo limite esgotado', { isTimeout: true }),
    );
    mockedFetchSummary.mockResolvedValue([]);

    const result = await syncIpcaDataForProfile(SAMPLE_PROFILE, SAMPLE_ITEMS, {
      force: true,
    });

    expect(result.synced).toBe(false);
    expect(result.fromCache).toBe(true);
    expect(result.latestPeriod).toBe('202610');
    expect(result.error).toContain('IBGE');
    expect(mockedUpsertSyncMetadata).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'error',
        latestPeriod: '202610',
      }),
    );
  });

  it('ensureMunicipalitiesForUf uses cache first, fetches when empty, and falls back offline', async () => {
    // 1. Cache hit
    mockedGetMunicipalitiesByUf.mockResolvedValueOnce([
      {
        ibgeCode: '3550308',
        ufSigla: 'SP',
        name: 'São Paulo',
        nameNormalized: 'sao paulo',
      },
    ]);
    const cachedRes = await ensureMunicipalitiesForUf('SP');
    expect(cachedRes.fromCache).toBe(true);
    expect(cachedRes.usedOfflineFallback).toBe(false);
    expect(mockedFetchMunicipalities).not.toHaveBeenCalled();

    // 2. Cache miss + online fetch
    mockedGetMunicipalitiesByUf.mockResolvedValueOnce([]);
    mockedFetchMunicipalities.mockResolvedValueOnce([
      { ibgeCode: '4205407', name: 'Florianópolis' },
    ]);
    const onlineRes = await ensureMunicipalitiesForUf('SC');
    expect(onlineRes.fromCache).toBe(false);
    expect(onlineRes.usedOfflineFallback).toBe(false);
    expect(mockedSaveMunicipalitiesForUf).toHaveBeenCalledWith('SC', [
      { ibgeCode: '4205407', name: 'Florianópolis' },
    ]);

    // 3. Cache miss + offline fallback
    mockedGetMunicipalitiesByUf.mockResolvedValueOnce([]);
    mockedFetchMunicipalities.mockRejectedValueOnce(new Error('Network down'));
    const offlineRes = await ensureMunicipalitiesForUf('SC');
    expect(offlineRes.usedOfflineFallback).toBe(true);
    expect(offlineRes.cities.some((c) => c.ibgeCode === '4205407')).toBe(true);
  });
});
