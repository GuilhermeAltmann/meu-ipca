import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getDatabase } from '@/db/client';
import { getAllBasketItems } from '@/db/repositories/basketRepository';
import { getAllPriceLogs } from '@/db/repositories/priceLogRepository';
import { getUserProfile } from '@/db/repositories/profileRepository';
import type {
  BasketItem,
  IbgeLocalityLevel,
  ImportanceLevel,
  IpcaGroupId,
  LocalityMatchType,
  UserPriceLog,
  UserProfile,
  WeightMode,
} from '@/types/domain';
import { isValidPeriod } from '@/utils/periods';

export const BACKUP_SCHEMA_VERSION = 1 as const;

export interface BackupPayload {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  profile: UserProfile | null;
  basketItems: BasketItem[];
  priceLogs: UserPriceLog[];
}

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

const VALID_LEVELS = new Set<IbgeLocalityLevel>(['N1', 'N6', 'N7']);
const VALID_MATCH_TYPES = new Set<LocalityMatchType>([
  'exact',
  'state_proxy',
  'national_fallback',
  'national_manual',
]);
const VALID_WEIGHT_MODES = new Set<WeightMode>(['currency', 'level']);
const VALID_GROUPS = new Set<IpcaGroupId>([1, 2, 3, 4, 5, 6, 7, 8, 9]);
const VALID_IMPORTANCE = new Set<ImportanceLevel>([1, 2, 3]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new BackupValidationError(`Campo "${field}" inválido no backup.`);
  }
  return value;
}

function assertBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new BackupValidationError(`Campo "${field}" inválido no backup.`);
  }
  return value;
}

function validateProfile(raw: unknown): UserProfile | null {
  if (raw === null) {
    return null;
  }
  if (!isRecord(raw)) {
    throw new BackupValidationError('Campo "profile" inválido no backup.');
  }

  const level = assertString(
    raw.ibgeLocalityLevel,
    'profile.ibgeLocalityLevel',
  ) as IbgeLocalityLevel;
  if (!VALID_LEVELS.has(level)) {
    throw new BackupValidationError(
      'Nível territorial IBGE inválido no perfil do backup.',
    );
  }

  const matchType = assertString(
    raw.ibgeMatchType,
    'profile.ibgeMatchType',
  ) as LocalityMatchType;
  if (!VALID_MATCH_TYPES.has(matchType)) {
    throw new BackupValidationError('Tipo de cobertura IBGE inválido no backup.');
  }

  const weightMode = assertString(
    raw.weightMode,
    'profile.weightMode',
  ) as WeightMode;
  if (!VALID_WEIGHT_MODES.has(weightMode)) {
    throw new BackupValidationError('Modo de peso inválido no backup.');
  }

  return {
    ufSigla: assertString(raw.ufSigla, 'profile.ufSigla'),
    ufNome: assertString(raw.ufNome, 'profile.ufNome'),
    cityIbgeCode: assertString(raw.cityIbgeCode, 'profile.cityIbgeCode'),
    cityName: assertString(raw.cityName, 'profile.cityName'),
    ibgeLocalityLevel: level,
    ibgeLocalityCode: assertString(
      raw.ibgeLocalityCode,
      'profile.ibgeLocalityCode',
    ),
    ibgeLocalityLabel: assertString(
      raw.ibgeLocalityLabel,
      'profile.ibgeLocalityLabel',
    ),
    ibgeMatchType: matchType,
    preferNationalFallback: assertBoolean(
      raw.preferNationalFallback,
      'profile.preferNationalFallback',
    ),
    weightMode,
    onboardingCompleted: assertBoolean(
      raw.onboardingCompleted,
      'profile.onboardingCompleted',
    ),
    createdAt: assertString(raw.createdAt, 'profile.createdAt'),
    updatedAt: assertString(raw.updatedAt, 'profile.updatedAt'),
  };
}

function validateBasketItem(raw: unknown, index: number): BasketItem {
  if (!isRecord(raw)) {
    throw new BackupValidationError(`Item da cesta #${index} inválido.`);
  }

  const groupId = raw.groupId as IpcaGroupId;
  if (typeof groupId !== 'number' || !VALID_GROUPS.has(groupId)) {
    throw new BackupValidationError(
      `Grupo inválido no item da cesta #${index}.`,
    );
  }

  const importanceLevel = raw.importanceLevel as ImportanceLevel;
  if (
    typeof importanceLevel !== 'number' ||
    !VALID_IMPORTANCE.has(importanceLevel)
  ) {
    throw new BackupValidationError(
      `Nível de importância inválido no item #${index}.`,
    );
  }

  if (
    typeof raw.monthlySpendBrl !== 'number' ||
    !Number.isFinite(raw.monthlySpendBrl) ||
    raw.monthlySpendBrl < 0
  ) {
    throw new BackupValidationError(
      `Gasto mensal inválido no item #${index}.`,
    );
  }

  const catalogItemId =
    raw.catalogItemId === null
      ? null
      : assertString(raw.catalogItemId, `basketItems[${index}].catalogItemId`);
  const ibgeCode =
    raw.ibgeCode === null
      ? null
      : assertString(raw.ibgeCode, `basketItems[${index}].ibgeCode`);

  return {
    id: assertString(raw.id, `basketItems[${index}].id`),
    catalogItemId,
    ibgeCode,
    displayName: assertString(
      raw.displayName,
      `basketItems[${index}].displayName`,
    ),
    groupId,
    unitLabel: assertString(raw.unitLabel, `basketItems[${index}].unitLabel`),
    isCustom: assertBoolean(raw.isCustom, `basketItems[${index}].isCustom`),
    isActive: assertBoolean(raw.isActive, `basketItems[${index}].isActive`),
    monthlySpendBrl: raw.monthlySpendBrl,
    importanceLevel,
    createdAt: assertString(raw.createdAt, `basketItems[${index}].createdAt`),
    updatedAt: assertString(raw.updatedAt, `basketItems[${index}].updatedAt`),
  };
}

function validatePriceLog(raw: unknown, index: number): UserPriceLog {
  if (!isRecord(raw)) {
    throw new BackupValidationError(`Registro de preço #${index} inválido.`);
  }

  const period = assertString(raw.period, `priceLogs[${index}].period`);
  if (!isValidPeriod(period)) {
    throw new BackupValidationError(
      `Período inválido ("${period}") no registro de preço #${index}.`,
    );
  }

  if (
    typeof raw.priceBrl !== 'number' ||
    !Number.isFinite(raw.priceBrl) ||
    raw.priceBrl <= 0
  ) {
    throw new BackupValidationError(
      `Preço inválido no registro de preço #${index}.`,
    );
  }

  const note =
    raw.note === null || raw.note === undefined
      ? null
      : assertString(raw.note, `priceLogs[${index}].note`);

  return {
    id: assertString(raw.id, `priceLogs[${index}].id`),
    basketItemId: assertString(
      raw.basketItemId,
      `priceLogs[${index}].basketItemId`,
    ),
    period,
    priceBrl: raw.priceBrl,
    note,
    createdAt: assertString(raw.createdAt, `priceLogs[${index}].createdAt`),
    updatedAt: assertString(raw.updatedAt, `priceLogs[${index}].updatedAt`),
  };
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!isRecord(raw)) {
    throw new BackupValidationError('Arquivo de backup em formato inválido.');
  }

  if (raw.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new BackupValidationError(
      `Versão de backup não suportada: ${String(raw.schemaVersion)}.`,
    );
  }

  const exportedAt = assertString(raw.exportedAt, 'exportedAt');
  const profile = validateProfile(raw.profile);

  if (!Array.isArray(raw.basketItems)) {
    throw new BackupValidationError(
      'Lista "basketItems" ausente ou inválida no backup.',
    );
  }
  if (!Array.isArray(raw.priceLogs)) {
    throw new BackupValidationError(
      'Lista "priceLogs" ausente ou inválida no backup.',
    );
  }

  const basketItems = raw.basketItems.map(validateBasketItem);
  const priceLogs = raw.priceLogs.map(validatePriceLog);

  const basketIds = new Set(basketItems.map((i) => i.id));
  for (const log of priceLogs) {
    if (!basketIds.has(log.basketItemId)) {
      throw new BackupValidationError(
        `Preço próprio refere-se a item inexistente ("${log.basketItemId}").`,
      );
    }
  }

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    profile,
    basketItems,
    priceLogs,
  };
}

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [profile, basketItems, priceLogs] = await Promise.all([
    getUserProfile(),
    getAllBasketItems(),
    getAllPriceLogs(),
  ]);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profile,
    basketItems,
    priceLogs,
  };
}

export async function exportBackupToFile(): Promise<{
  uri: string;
  shared: boolean;
}> {
  const payload = await buildBackupPayload();
  const dateStamp = payload.exportedAt.slice(0, 10);
  const filename = `meu-ipca-backup-${dateStamp}.json`;
  const file = new File(Paths.cache, filename);

  file.write(JSON.stringify(payload, null, 2));

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Exportar backup do Meu IPCA',
    });
  }

  return { uri: file.uri, shared: canShare };
}

export async function readBackupFileUri(uri: string): Promise<string> {
  const file = new File(uri);
  return file.text();
}

export async function importBackupFromJson(
  jsonString: string,
): Promise<BackupPayload> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new BackupValidationError(
      'O arquivo selecionado não é um JSON válido.',
    );
  }

  const payload = validateBackupPayload(parsed);
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM user_price_logs;');
    await db.runAsync('DELETE FROM user_basket_items;');
    await db.runAsync('DELETE FROM user_profile;');

    if (payload.profile) {
      const p = payload.profile;
      await db.runAsync(
        `INSERT INTO user_profile (
          id, uf_sigla, uf_nome, city_ibge_code, city_name,
          ibge_locality_level, ibge_locality_code, ibge_locality_label,
          ibge_match_type, prefer_national_fallback, weight_mode,
          onboarding_completed, created_at, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        p.ufSigla,
        p.ufNome,
        p.cityIbgeCode,
        p.cityName,
        p.ibgeLocalityLevel,
        p.ibgeLocalityCode,
        p.ibgeLocalityLabel,
        p.ibgeMatchType,
        p.preferNationalFallback ? 1 : 0,
        p.weightMode,
        p.onboardingCompleted ? 1 : 0,
        p.createdAt,
        p.updatedAt,
      );
    }

    for (const item of payload.basketItems) {
      await db.runAsync(
        `INSERT INTO user_basket_items (
          id, catalog_item_id, ibge_code, display_name, group_id,
          unit_label, is_custom, is_active, monthly_spend_brl,
          importance_level, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        item.id,
        item.catalogItemId,
        item.ibgeCode,
        item.displayName,
        item.groupId,
        item.unitLabel,
        item.isCustom ? 1 : 0,
        item.isActive ? 1 : 0,
        item.monthlySpendBrl,
        item.importanceLevel,
        item.createdAt,
        item.updatedAt,
      );
    }

    for (const log of payload.priceLogs) {
      await db.runAsync(
        `INSERT INTO user_price_logs (
          id, basket_item_id, period, price_brl, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
        log.id,
        log.basketItemId,
        log.period,
        log.priceBrl,
        log.note,
        log.createdAt,
        log.updatedAt,
      );
    }
  });

  return payload;
}
