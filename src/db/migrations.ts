import type { SQLiteDatabase } from 'expo-sqlite';

export const CURRENT_SCHEMA_VERSION = 1;

export const MIGRATION_V1_SQL = `
CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  uf_sigla TEXT NOT NULL,
  uf_nome TEXT NOT NULL,
  city_ibge_code TEXT NOT NULL,
  city_name TEXT NOT NULL,
  ibge_locality_level TEXT NOT NULL,
  ibge_locality_code TEXT NOT NULL,
  ibge_locality_label TEXT NOT NULL,
  ibge_match_type TEXT NOT NULL,
  prefer_national_fallback INTEGER NOT NULL DEFAULT 0,
  weight_mode TEXT NOT NULL DEFAULT 'currency',
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_basket_items (
  id TEXT PRIMARY KEY,
  catalog_item_id TEXT UNIQUE,
  ibge_code TEXT,
  display_name TEXT NOT NULL,
  group_id INTEGER NOT NULL,
  unit_label TEXT NOT NULL DEFAULT 'Unidade',
  is_custom INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  monthly_spend_brl REAL NOT NULL DEFAULT 100.0,
  importance_level INTEGER NOT NULL DEFAULT 2,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_basket_active ON user_basket_items (is_active);
CREATE INDEX IF NOT EXISTS idx_basket_ibge_code ON user_basket_items (ibge_code);

CREATE TABLE IF NOT EXISTS ibge_observations (
  locality_level TEXT NOT NULL,
  locality_code TEXT NOT NULL,
  c315_code TEXT NOT NULL,
  variable_id TEXT NOT NULL,
  period TEXT NOT NULL,
  value REAL,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (locality_level, locality_code, c315_code, variable_id, period)
);

CREATE INDEX IF NOT EXISTS idx_ibge_obs_lookup
  ON ibge_observations (locality_level, locality_code, variable_id, period);

CREATE TABLE IF NOT EXISTS user_price_logs (
  id TEXT PRIMARY KEY,
  basket_item_id TEXT NOT NULL,
  period TEXT NOT NULL,
  price_brl REAL NOT NULL CHECK (price_brl > 0),
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (basket_item_id, period),
  FOREIGN KEY (basket_item_id) REFERENCES user_basket_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_price_logs_item_period
  ON user_price_logs (basket_item_id, period);

CREATE TABLE IF NOT EXISTS municipalities_cache (
  ibge_code TEXT PRIMARY KEY,
  uf_sigla TEXT NOT NULL,
  name TEXT NOT NULL,
  name_normalized TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_municipalities_uf
  ON municipalities_cache (uf_sigla, name_normalized);

CREATE TABLE IF NOT EXISTS sync_metadata (
  sync_key TEXT PRIMARY KEY,
  last_synced_at TEXT NOT NULL,
  latest_period TEXT,
  status TEXT NOT NULL,
  error_message TEXT
);
`;

interface UserVersionRow {
  user_version: number;
}

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<UserVersionRow>('PRAGMA user_version;');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (currentVersion < 1) {
      await db.execAsync(MIGRATION_V1_SQL);
      await db.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};`);
    }
  });
}
