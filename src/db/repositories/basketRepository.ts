import { getDatabase } from '@/db/client';
import type {
  BasketItem,
  CatalogItem,
  ImportanceLevel,
  IpcaGroupId,
} from '@/types/domain';

interface BasketItemRow {
  id: string;
  catalog_item_id: string | null;
  ibge_code: string | null;
  display_name: string;
  group_id: IpcaGroupId;
  unit_label: string;
  is_custom: number;
  is_active: number;
  monthly_spend_brl: number;
  importance_level: ImportanceLevel;
  created_at: string;
  updated_at: string;
}

export interface AddCustomItemInput {
  displayName: string;
  groupId: IpcaGroupId;
  unitLabel?: string;
  monthlySpendBrl?: number;
  importanceLevel?: ImportanceLevel;
}

export interface UpdateBasketItemWeightsInput {
  monthlySpendBrl?: number;
  importanceLevel?: ImportanceLevel;
}

export type UpsertBasketItemInput = Omit<BasketItem, 'createdAt' | 'updatedAt'> & {
  createdAt?: string;
  updatedAt?: string;
};

function mapRowToBasketItem(row: BasketItemRow): BasketItem {
  return {
    id: row.id,
    catalogItemId: row.catalog_item_id,
    ibgeCode: row.ibge_code,
    displayName: row.display_name,
    groupId: row.group_id,
    unitLabel: row.unit_label,
    isCustom: row.is_custom === 1,
    isActive: row.is_active === 1,
    monthlySpendBrl: row.monthly_spend_brl,
    importanceLevel: row.importance_level,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generateCustomItemId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `custom_${Date.now()}_${randomPart}`;
}

export async function getAllBasketItems(): Promise<BasketItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<BasketItemRow>(
    `SELECT * FROM user_basket_items
     ORDER BY group_id ASC, display_name COLLATE NOCASE ASC;`,
  );
  return rows.map(mapRowToBasketItem);
}

export async function getActiveBasketItems(): Promise<BasketItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<BasketItemRow>(
    `SELECT * FROM user_basket_items
     WHERE is_active = 1
     ORDER BY group_id ASC, display_name COLLATE NOCASE ASC;`,
  );
  return rows.map(mapRowToBasketItem);
}

export async function getBasketItemById(id: string): Promise<BasketItem | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<BasketItemRow>(
    'SELECT * FROM user_basket_items WHERE id = ?;',
    id,
  );
  return row ? mapRowToBasketItem(row) : null;
}

export async function upsertBasketItems(
  items: readonly UpsertBasketItemInput[],
): Promise<void> {
  if (items.length === 0) {
    return;
  }

  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const item of items) {
      const createdAt = item.createdAt ?? now;
      const updatedAt = item.updatedAt ?? now;
      const safeSpend =
        Number.isFinite(item.monthlySpendBrl) && item.monthlySpendBrl >= 0
          ? item.monthlySpendBrl
          : 0;

      await db.runAsync(
        `INSERT INTO user_basket_items (
          id,
          catalog_item_id,
          ibge_code,
          display_name,
          group_id,
          unit_label,
          is_custom,
          is_active,
          monthly_spend_brl,
          importance_level,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          catalog_item_id = excluded.catalog_item_id,
          ibge_code = excluded.ibge_code,
          display_name = excluded.display_name,
          group_id = excluded.group_id,
          unit_label = excluded.unit_label,
          is_custom = excluded.is_custom,
          is_active = excluded.is_active,
          monthly_spend_brl = excluded.monthly_spend_brl,
          importance_level = excluded.importance_level,
          updated_at = excluded.updated_at;`,
        item.id,
        item.catalogItemId,
        item.ibgeCode,
        item.displayName,
        item.groupId,
        item.unitLabel,
        item.isCustom ? 1 : 0,
        item.isActive ? 1 : 0,
        safeSpend,
        item.importanceLevel,
        createdAt,
        updatedAt,
      );
    }
  });
}

export async function addCatalogItemToBasket(
  catalogItem: CatalogItem,
  monthlySpendBrl = 100,
  importanceLevel: ImportanceLevel = 2,
): Promise<BasketItem> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const safeSpend =
    Number.isFinite(monthlySpendBrl) && monthlySpendBrl >= 0
      ? monthlySpendBrl
      : 100;

  await db.runAsync(
    `INSERT INTO user_basket_items (
      id,
      catalog_item_id,
      ibge_code,
      display_name,
      group_id,
      unit_label,
      is_custom,
      is_active,
      monthly_spend_brl,
      importance_level,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?)
    ON CONFLICT(catalog_item_id) DO UPDATE SET
      ibge_code = excluded.ibge_code,
      display_name = excluded.display_name,
      group_id = excluded.group_id,
      unit_label = excluded.unit_label,
      is_active = 1,
      updated_at = excluded.updated_at;`,
    catalogItem.id,
    catalogItem.id,
    catalogItem.ibgeCode,
    catalogItem.displayName,
    catalogItem.groupId,
    catalogItem.defaultUnit,
    safeSpend,
    importanceLevel,
    now,
    now,
  );

  const saved = await db.getFirstAsync<BasketItemRow>(
    'SELECT * FROM user_basket_items WHERE catalog_item_id = ?;',
    catalogItem.id,
  );

  if (!saved) {
    throw new Error(`Failed to persist catalog item "${catalogItem.id}"`);
  }

  return mapRowToBasketItem(saved);
}

export async function addCustomItemToBasket(
  input: AddCustomItemInput,
): Promise<BasketItem> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = generateCustomItemId();
  const displayName = input.displayName.trim();

  if (displayName.length === 0) {
    throw new Error('Custom basket item displayName cannot be empty.');
  }

  const unitLabel = input.unitLabel?.trim() || 'Unidade';
  const monthlySpendBrl =
    input.monthlySpendBrl !== undefined &&
    Number.isFinite(input.monthlySpendBrl) &&
    input.monthlySpendBrl >= 0
      ? input.monthlySpendBrl
      : 100;
  const importanceLevel: ImportanceLevel = input.importanceLevel ?? 2;

  await db.runAsync(
    `INSERT INTO user_basket_items (
      id,
      catalog_item_id,
      ibge_code,
      display_name,
      group_id,
      unit_label,
      is_custom,
      is_active,
      monthly_spend_brl,
      importance_level,
      created_at,
      updated_at
    ) VALUES (?, NULL, NULL, ?, ?, ?, 1, 1, ?, ?, ?, ?);`,
    id,
    displayName,
    input.groupId,
    unitLabel,
    monthlySpendBrl,
    importanceLevel,
    now,
    now,
  );

  return {
    id,
    catalogItemId: null,
    ibgeCode: null,
    displayName,
    groupId: input.groupId,
    unitLabel,
    isCustom: true,
    isActive: true,
    monthlySpendBrl,
    importanceLevel,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateBasketItemWeights(
  id: string,
  weights: UpdateBasketItemWeightsInput,
): Promise<void> {
  const fields: string[] = [];
  const values: (number | string)[] = [];

  if (weights.monthlySpendBrl !== undefined) {
    const safeSpend =
      Number.isFinite(weights.monthlySpendBrl) && weights.monthlySpendBrl >= 0
        ? weights.monthlySpendBrl
        : 0;
    fields.push('monthly_spend_brl = ?');
    values.push(safeSpend);
  }

  if (weights.importanceLevel !== undefined) {
    fields.push('importance_level = ?');
    values.push(weights.importanceLevel);
  }

  if (fields.length === 0) {
    return;
  }

  const db = await getDatabase();
  const updatedAt = new Date().toISOString();
  fields.push('updated_at = ?');
  values.push(updatedAt, id);

  await db.runAsync(
    `UPDATE user_basket_items SET ${fields.join(', ')} WHERE id = ?;`,
    ...values,
  );
}

export async function setBasketItemActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const db = await getDatabase();
  const updatedAt = new Date().toISOString();
  await db.runAsync(
    'UPDATE user_basket_items SET is_active = ?, updated_at = ? WHERE id = ?;',
    isActive ? 1 : 0,
    updatedAt,
    id,
  );
}

export async function deleteBasketItem(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM user_basket_items WHERE id = ?;', id);
}
