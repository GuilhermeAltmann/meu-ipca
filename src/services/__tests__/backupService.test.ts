import { getDatabase } from '@/db/client';
import { getAllBasketItems } from '@/db/repositories/basketRepository';
import { getAllPriceLogs } from '@/db/repositories/priceLogRepository';
import { getUserProfile } from '@/db/repositories/profileRepository';
import {
  BACKUP_SCHEMA_VERSION,
  BackupValidationError,
  buildBackupPayload,
  importBackupFromJson,
  validateBackupPayload,
  type BackupPayload,
} from '@/services/backupService';

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Paths: { cache: '/tmp' },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(),
}));
jest.mock('@/db/client', () => ({
  getDatabase: jest.fn(),
}));
jest.mock('@/db/repositories/profileRepository', () => ({
  getUserProfile: jest.fn(),
}));
jest.mock('@/db/repositories/basketRepository', () => ({
  getAllBasketItems: jest.fn(),
}));
jest.mock('@/db/repositories/priceLogRepository', () => ({
  getAllPriceLogs: jest.fn(),
}));

const mockedGetDatabase = jest.mocked(getDatabase);
const mockedGetUserProfile = jest.mocked(getUserProfile);
const mockedGetAllBasketItems = jest.mocked(getAllBasketItems);
const mockedGetAllPriceLogs = jest.mocked(getAllPriceLogs);

const VALID_BACKUP: BackupPayload = {
  schemaVersion: BACKUP_SCHEMA_VERSION,
  exportedAt: '2026-12-27T12:00:00.000Z',
  profile: {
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
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  basketItems: [
    {
      id: 'arroz',
      catalogItemId: 'arroz',
      ibgeCode: '7173',
      displayName: 'Arroz',
      groupId: 1,
      unitLabel: 'Pacote 5 kg',
      isCustom: false,
      isActive: true,
      monthlySpendBrl: 65,
      importanceLevel: 2,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ],
  priceLogs: [
    {
      id: 'arroz_202611',
      basketItemId: 'arroz',
      period: '202611',
      priceBrl: 32.5,
      note: 'Atacadão',
      createdAt: '2026-11-15T00:00:00.000Z',
      updatedAt: '2026-11-15T00:00:00.000Z',
    },
  ],
};

describe('backupService (T28)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('builds a schemaVersion=1 backup payload from repositories', async () => {
    mockedGetUserProfile.mockResolvedValue(VALID_BACKUP.profile);
    mockedGetAllBasketItems.mockResolvedValue(VALID_BACKUP.basketItems);
    mockedGetAllPriceLogs.mockResolvedValue(VALID_BACKUP.priceLogs);

    const payload = await buildBackupPayload();
    expect(payload.schemaVersion).toBe(1);
    expect(payload.profile?.cityName).toBe('São Paulo');
    expect(payload.basketItems).toHaveLength(1);
    expect(payload.priceLogs).toHaveLength(1);
  });

  it('validates a round-trip serialized backup payload and restores inside a transaction', async () => {
    const runAsync = jest.fn(async () => ({}));
    const withTransactionAsync = jest.fn(async (fn: () => Promise<void>) => {
      await fn();
    });
    mockedGetDatabase.mockResolvedValue({
      runAsync,
      withTransactionAsync,
    } as never);

    const json = JSON.stringify(VALID_BACKUP);
    const restored = await importBackupFromJson(json);

    expect(restored).toEqual(VALID_BACKUP);
    expect(withTransactionAsync).toHaveBeenCalledTimes(1);
    // 3 deletes + 1 profile + 1 basket item + 1 price log = 6 statements
    expect(runAsync).toHaveBeenCalledTimes(6);
  });

  it('rejects malformed JSON, unsupported schemaVersion, and invalid price logs', async () => {
    await expect(importBackupFromJson('{invalid json')).rejects.toThrow(
      BackupValidationError,
    );

    expect(() =>
      validateBackupPayload({ ...VALID_BACKUP, schemaVersion: 99 }),
    ).toThrow(BackupValidationError);

    expect(() =>
      validateBackupPayload({
        ...VALID_BACKUP,
        priceLogs: [
          { ...VALID_BACKUP.priceLogs[0], priceBrl: -10 },
        ],
      }),
    ).toThrow(BackupValidationError);

    expect(() =>
      validateBackupPayload({
        ...VALID_BACKUP,
        priceLogs: [
          { ...VALID_BACKUP.priceLogs[0], basketItemId: 'item_inexistente' },
        ],
      }),
    ).toThrow(BackupValidationError);
  });
});
