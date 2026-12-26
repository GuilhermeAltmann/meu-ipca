# Especificação do Banco de Dados Local (SQLite)

O aplicativo **Meu IPCA** é **100% local (offline-first)** utilizando `expo-sqlite` (API moderna do Expo SDK 52+, via `SQLite.openDatabaseAsync`). Não existe backend próprio nem autenticação.

---

## 1. Convenções Gerais

- **Nome do arquivo SQLite:** `meu_ipca.db`
- **Versionamento de schema:** Gerenciado via `PRAGMA user_version` no módulo `src/db/migrations.ts`.
- **Chaves estrangeiras:** Sempre executar `PRAGMA foreign_keys = ON;` ao abrir a conexão.
- **Formato de período:** String fixa `YYYYMM` (6 dígitos, ex.: `'202611'`), compatível 1:1 com a API do IBGE.
- **Formato de timestamps:** ISO-8601 UTC string (`new Date().toISOString()`).
- **Booleanos no SQLite:** `INTEGER` (`0` = falso, `1` = verdadeiro).
- **Valores monetários / percentuais:** `REAL` (validados na camada TypeScript com `Number.isFinite`).

---

## 2. Schema SQL Completo (v1)

```sql
-- 1. Perfil local do usuário (sempre no máximo 1 registro: id = 1)
CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  uf_sigla TEXT NOT NULL,                 -- Ex: 'SP', 'SC', 'DF'
  uf_nome TEXT NOT NULL,                  -- Ex: 'São Paulo'
  city_ibge_code TEXT NOT NULL,           -- Ex: '3550308'
  city_name TEXT NOT NULL,                -- Ex: 'São Paulo'
  ibge_locality_level TEXT NOT NULL,      -- 'N1' | 'N6' | 'N7'
  ibge_locality_code TEXT NOT NULL,       -- '1' | '5300108' | '3501'
  ibge_locality_label TEXT NOT NULL,      -- Ex: 'RM São Paulo - SP'
  ibge_match_type TEXT NOT NULL,          -- 'exact' | 'state_proxy' | 'national_fallback' | 'national_manual'
  prefer_national_fallback INTEGER NOT NULL DEFAULT 0,
  weight_mode TEXT NOT NULL DEFAULT 'currency', -- 'currency' (R$/mês) | 'level' (Baixo/Médio/Alto)
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 2. Itens na cesta pessoal do usuário
-- Pode apontar para um item do catálogo IBGE (catalog_item_id != NULL)
-- ou ser um item 100% customizado criado pelo usuário (is_custom = 1, ibge_code = NULL).
CREATE TABLE IF NOT EXISTS user_basket_items (
  id TEXT PRIMARY KEY,                    -- UUID ou catalog_item_id para itens do catálogo
  catalog_item_id TEXT UNIQUE,            -- Ex: 'arroz' (NULL se for item customizado)
  ibge_code TEXT,                         -- Código c315 (ex: '7173') ou NULL se customizado
  display_name TEXT NOT NULL,             -- Nome exibido na cesta
  group_id INTEGER NOT NULL,              -- 1 a 9 (grupos oficiais IBGE)
  unit_label TEXT NOT NULL DEFAULT 'Unidade',
  is_custom INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,   -- 1 = entra no cálculo; 0 = pausado
  monthly_spend_brl REAL NOT NULL DEFAULT 100.0, -- Usado quando weight_mode = 'currency'
  importance_level INTEGER NOT NULL DEFAULT 2,   -- 1 = Baixo, 2 = Médio, 3 = Alto (weight_mode = 'level')
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_basket_active ON user_basket_items (is_active);
CREATE INDEX IF NOT EXISTS idx_basket_ibge_code ON user_basket_items (ibge_code);

-- 3. Cache local de variações oficiais do IBGE (Tabela 7060)
CREATE TABLE IF NOT EXISTS ibge_observations (
  locality_level TEXT NOT NULL,           -- 'N1' | 'N6' | 'N7'
  locality_code TEXT NOT NULL,            -- '1' | '3501' | '5300108'
  c315_code TEXT NOT NULL,                -- '7169' (Índice geral) ou código do item
  variable_id TEXT NOT NULL,              -- '63' (mensal) | '69' (ano) | '2265' (12M) | '66' (peso)
  period TEXT NOT NULL,                   -- 'YYYYMM'
  value REAL,                             -- NULL quando IBGE retorna '..', '...', 'X'
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (locality_level, locality_code, c315_code, variable_id, period)
);

CREATE INDEX IF NOT EXISTS idx_ibge_obs_lookup
  ON ibge_observations (locality_level, locality_code, variable_id, period);

-- 4. Registros de preços próprios lançados pelo usuário (modo híbrido / override)
-- Permite o usuário informar quanto efetivamente pagou em um mês por um item.
CREATE TABLE IF NOT EXISTS user_price_logs (
  id TEXT PRIMARY KEY,                    -- Ex: `${basketItemId}_${period}`
  basket_item_id TEXT NOT NULL,
  period TEXT NOT NULL,                   -- 'YYYYMM'
  price_brl REAL NOT NULL CHECK (price_brl > 0),
  note TEXT,                              -- Opcional: ex. "Mercado Atacadão"
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (basket_item_id, period),
  FOREIGN KEY (basket_item_id) REFERENCES user_basket_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_price_logs_item_period
  ON user_price_logs (basket_item_id, period);

-- 5. Cache de municípios por UF (API de Localidades v1)
CREATE TABLE IF NOT EXISTS municipalities_cache (
  ibge_code TEXT PRIMARY KEY,             -- Código de 7 dígitos (ex: '3550308')
  uf_sigla TEXT NOT NULL,                 -- Ex: 'SP'
  name TEXT NOT NULL,                     -- Ex: 'São Paulo'
  name_normalized TEXT NOT NULL,          -- Sem acentos e minúsculo para busca rápida
  fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_municipalities_uf
  ON municipalities_cache (uf_sigla, name_normalized);

-- 6. Metadados de sincronização
CREATE TABLE IF NOT EXISTS sync_metadata (
  sync_key TEXT PRIMARY KEY,              -- Ex: 'ibge_7060_N7_3501' ou 'ibge_periods'
  last_synced_at TEXT NOT NULL,
  latest_period TEXT,                     -- Ex: '202611'
  status TEXT NOT NULL,                   -- 'success' | 'error'
  error_message TEXT
);
```

---

## 3. Contratos TypeScript de Domínio (`src/types/domain.ts`)

Todos os repositórios SQLite devem mapear linhas do banco para estas interfaces exatas:

```typescript
export type IbgeLocalityLevel = 'N1' | 'N6' | 'N7';

export type LocalityMatchType =
  | 'exact'
  | 'state_proxy'
  | 'national_fallback'
  | 'national_manual';

export type WeightMode = 'currency' | 'level';

export type ImportanceLevel = 1 | 2 | 3; // 1 = Baixo, 2 = Médio, 3 = Alto

export interface UserProfile {
  ufSigla: string;
  ufNome: string;
  cityIbgeCode: string;
  cityName: string;
  ibgeLocalityLevel: IbgeLocalityLevel;
  ibgeLocalityCode: string;
  ibgeLocalityLabel: string;
  ibgeMatchType: LocalityMatchType;
  preferNationalFallback: boolean;
  weightMode: WeightMode;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BasketItem {
  id: string;
  catalogItemId: string | null;
  ibgeCode: string | null;
  displayName: string;
  groupId: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  unitLabel: string;
  isCustom: boolean;
  isActive: boolean;
  monthlySpendBrl: number;
  importanceLevel: ImportanceLevel;
  createdAt: string;
  updatedAt: string;
}

export interface UserPriceLog {
  id: string;
  basketItemId: string;
  period: string; // 'YYYYMM'
  priceBrl: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IbgeObservation {
  localityLevel: IbgeLocalityLevel;
  localityCode: string;
  c315Code: string;
  variableId: '63' | '69' | '2265' | '66';
  period: string; // 'YYYYMM'
  value: number | null;
  fetchedAt: string;
}
```

---

## 4. Política de Cache & Atualização

1. **TTL de períodos IBGE (`sync_key = 'ibge_periods'`):** 24 horas. Se o último sync tiver menos de 24h e o usuário não acionar *pull-to-refresh*, usa o cache local sem chamada de rede.
2. **Pull-to-refresh manual:** Sempre ignora o TTL, consulta a API do IBGE e faz `INSERT OR REPLACE` em `ibge_observations`.
3. **Troca de UF/Cidade ou adição de novo item na cesta:** Verifica se existem observações em `ibge_observations` para os códigos `c315` ativos naquela localidade; busca apenas os códigos faltantes (ou os últimos 12 meses de todos os ativos em uma única requisição otimizada).
4. **Exportação e Backup (Fase 6):** Permite exportar um arquivo JSON contendo `user_profile`, `user_basket_items` e `user_price_logs` (sem incluir `ibge_observations` para manter o backup leve).
