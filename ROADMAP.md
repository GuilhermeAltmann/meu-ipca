# ROADMAP.md — Plano Detalhado de Implementação (Tarefas Atômicas)

Este roadmap foi projetado especificamente para execução incremental por **modelos de IA menores** (1 tarefa por sessão/commit). Cada tarefa (`T01` a `T30`) tem escopo reduzido, dependências explícitas, contratos exatos e critérios objetivos de aceite.

> **Antes de começar qualquer tarefa:** leia [`GEMINI.md`](GEMINI.md) e siga o workflow obrigatório da Seção 6.

---

## Visão Geral das Fases

| Fase | Foco | Tarefas | Status |
| :---: | :--- | :---: | :---: |
| **1** | Bootstrap Expo/Android, Tipagem e Catálogo de 72 Itens | `T01` – `T05` | Concluída |
| **2** | Domínio Puro e Motor Matemático (100% testado) | `T06` – `T08` | Concluída |
| **3** | Banco de Dados Local SQLite (Offline-First) | `T09` – `T13` | Concluída |
| **4** | Cliente API IBGE v3, Sincronização e Store Zustand | `T14` – `T16` | Concluída |
| **5** | Design System, Navegação e Onboarding (UF/Cidade + Cesta) | `T17` – `T21` | Concluída |
| **6** | Telas Principais (Dashboard, Cesta, Catálogo, Preços, Histórico) | `T22` – `T27` | Concluída |
| **7** | Backup JSON, Ajustes, Polimento Android e Release MVP | `T28` – `T30` | Concluída |

---

## Fase 1 — Bootstrap, Tipagem e Dados Estáticos

### [x] `T01` — Scaffold do Projeto Expo (Android + TypeScript + Expo Router + Jest)
- **Dependências:** Nenhuma
- **Spec de referência:** `GEMINI.md` (Seções 3 e 4)
- **Arquivos a criar/configurar:** `package.json`, `tsconfig.json`, `app.json`, `babel.config.js`, `jest.config.js`, `.gitignore`, pastas vazias em `src/` e `app/`
- **O que implementar:**
  - Inicializar projeto Expo com TypeScript (`strict: true`), `expo-router`, `expo-sqlite`, `zustand`, `lucide-react-native`, `react-native-svg`, `react-native-safe-area-context`, `expo-file-system`, `expo-sharing`, `expo-document-picker`.
  - Configurar `app.json` com `name: "Meu IPCA"`, `slug: "meu-ipca"`, `scheme: "meu-ipca"`, `android.package: "com.guilhermealtmann.meuipca"`.
  - Configurar Jest (`jest` + `ts-jest` ou `jest-expo`) e scripts npm: `"test"`, `"typecheck": "tsc --noEmit"`, `"android": "expo start --android"`.
  - Configurar path alias `@/*` apontando para `./src/*` no `tsconfig.json` e `jest.config.js` (opcional; se não usar alias, padronizar imports relativos limpos e documentar no log de handoff).
- **Critérios de Aceite:**
  - `npx tsc --noEmit` passa com 0 erros.
  - `npm test` executa sem erro de configuração (pode incluir 1 teste smoke simples).

---

### [x] `T02` — Contratos TypeScript de Domínio e API do IBGE
- **Dependências:** `T01`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (Seção 3), `docs/IBGE_API_AND_CATALOG.md` (Seção 1)
- **Arquivos a criar:** `src/types/domain.ts`, `src/types/ibge.ts`
- **O que implementar:**
  - `src/types/domain.ts`: exportar `IbgeLocalityLevel`, `LocalityMatchType`, `WeightMode`, `ImportanceLevel`, `IpcaGroupId` (`1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9`), `UserProfile`, `BasketItem`, `UserPriceLog`, `IbgeObservation`, `CatalogItem`, `IpcaGroup`, `ResolvedLocality`, `MonthlyCalculationResult`, `ItemCalculationResult`, `GroupCalculationResult`, `AccumulatedResult`.
  - `src/types/ibge.ts`: exportar interfaces brutas das respostas JSON da API v3 de Agregados (`IbgeAggregateVariableResponse`, `IbgePeriodResponse`) e API v1 de Localidades (`IbgeStateResponse`, `IbgeMunicipalityResponse`).
- **Critérios de Aceite:**
  - Zero uso de `any`.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T03` — Dados Estáticos de Estados (27 UFs), Capitais e Grupos Oficiais IPCA
- **Dependências:** `T02`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seções 2 e 3)
- **Arquivos a criar:** `src/data/brazilStates.ts`, `src/data/ipcaGroups.ts`
- **O que implementar:**
  - `src/data/brazilStates.ts`:
    - Constante `BRAZIL_STATES` com todas as **27 UFs** ordenadas alfabeticamente (`sigla`, `nome`, `ibgeUfCode`, `capitalName`, `capitalIbgeCode`, `ipcaArea?: { level: 'N6' | 'N7', code: string, label: string }`).
    - Constante `OFFLINE_FALLBACK_CITIES_BY_UF`: mapa de UF → lista mínima de capitais + principais cidades para funcionamento 100% offline antes do primeiro sync de municípios.
  - `src/data/ipcaGroups.ts`:
    - Constante `IPCA_GENERAL_CODE = '7169'`.
    - Constante `IPCA_GROUPS` com os **9 grupos oficiais** (`id`, `ibgeCode`, `name`, `shortName`, `color`, `iconName`).
    - Helper `getIpcaGroupById(groupId: IpcaGroupId): IpcaGroup`.
- **Critérios de Aceite:**
  - Exatamente 27 UFs, exatamente 16 UFs com `ipcaArea` definida (10 `N7` + 6 `N6`), exatamente 9 grupos em `IPCA_GROUPS`.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T04` — Catálogo Curado de 72 Itens Reais do IPCA e Perfis de Onboarding
- **Dependências:** `T02`, `T03`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seções 4 e 5)
- **Arquivos a criar:** `src/data/ipcaCatalog.ts`, `src/data/starterProfiles.ts`, `src/data/__tests__/ipcaCatalog.test.ts`
- **O que implementar:**
  - `src/data/ipcaCatalog.ts`:
    - Exportar `IPCA_CATALOG: readonly CatalogItem[]` contendo **todos os 72 itens** com os códigos `ibgeCode` (`c315`) idênticos à tabela da Seção 4 de `docs/IBGE_API_AND_CATALOG.md`.
    - Exportar helpers `getCatalogItemById(id: string)` e `getCatalogItemsByGroup(groupId: IpcaGroupId)`.
  - `src/data/starterProfiles.ts`:
    - Exportar `STARTER_PROFILES` com os 6 perfis pré-prontos (`essencial`, `motorista`, `transporte_publico`, `aluguel`, `pet`, `familia_criancas`) referenciando apenas IDs válidos de `IPCA_CATALOG`.
  - Teste unitário validando: `IPCA_CATALOG.length >= 72`, IDs únicos, `ibgeCode` únicos e numéricos, todos os 9 grupos representados, e todos os IDs em `STARTER_PROFILES` existem em `IPCA_CATALOG`.
- **Critérios de Aceite:**
  - `npx tsc --noEmit` e `npm test` passam 100%.

---

### [x] `T05` — Utilitários Puros (Períodos, Formatadores pt-BR e Parser IBGE)
- **Dependências:** `T01`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seção 1.1), `docs/CALCULATION_SPEC.md` (Seção 5), `GEMINI.md` (Seção 7)
- **Arquivos a criar:** `src/utils/periods.ts`, `src/utils/formatters.ts`, `src/utils/ibgeParser.ts`, `src/domain/__tests__/utils.test.ts`
- **O que implementar:**
  - `src/utils/periods.ts`:
    - `previousPeriod(period: string): string` (`'202601'` → `'202512'`)
    - `nextPeriod(period: string): string` (`'202612'` → `'202701'`)
    - `generatePeriodRange(endPeriod: string, months: number): string[]` (ordem cronológica crescente)
    - `getYtdPeriods(endPeriod: string): string[]` (`'202604'` → `['202601','202602','202603','202604']`)
    - `formatPeriodShort(period: string): string` (`'202611'` → `'Nov/2026'`)
    - `formatPeriodLong(period: string): string` (`'202611'` → `'Novembro de 2026'`)
  - `src/utils/formatters.ts`:
    - `formatPercent(value: number | null, showPlusSign?: boolean): string` (`0.42` → `'+0,42%'`, `-0.18` → `'-0,18%'`, `null` → `'—'`)
    - `formatPp(value: number | null): string` (`0.19` → `'+0,19 p.p.'`)
    - `formatBrl(value: number): string` (`1250` → `'R$ 1.250,00'`)
    - `parseBrlInput(raw: string): number | null` (aceita `'1250,50'`, `'1.250,50'`, `'1250.50'`, `'R$ 45,90'`; retorna `null` para texto inválido ou negativo)
    - `normalizeSearchText(text: string): string` (remove acentos via NFD + lowercase + trim)
  - `src/utils/ibgeParser.ts`:
    - `parseIbgeNumericValue(raw: string | null | undefined): number | null` (`'-'` → `0`; `'..'`, `'...'`, `'X'`, `''`, `null` → `null`; número válido → `number`)
- **Critérios de Aceite:**
  - Todos os testes em `utils.test.ts` cobrindo virada de ano, vírgula/ponto brasileiro e todos os códigos especiais do IBGE passam.
  - `npx tsc --noEmit && npm test` passam.

---

## Fase 2 — Domínio Puro e Motor Matemático

### [x] `T06` — Resolvedor Geográfico UF/Cidade → Localidade Oficial IPCA
- **Dependências:** `T02`, `T03`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seção 2)
- **Arquivos a criar:** `src/domain/localityResolver.ts`, `src/domain/__tests__/localityResolver.test.ts`
- **O que implementar:**
  - `resolveIpcaLocality(ufSigla: string, cityIbgeCode: string, preferNationalFallback?: boolean): ResolvedLocality`
  - Retornar `{ level, code, queryParam, label, matchType, explanationText }` exatamente conforme as 4 regras da Seção 2.3 de `docs/IBGE_API_AND_CATALOG.md`.
  - Testes unitários cobrindo: capital RM (`SP`/`3550308` → `N7[3501]`, `exact`), interior de UF com RM (`SP`/`3509502` Campinas → `N7[3501]`, `state_proxy`), capital N6 (`DF`/`5300108` → `N6[5300108]`, `exact`), interior de UF N6 (`GO`/outro → `N6[5208707]`, `state_proxy`), UF sem pesquisa (`SC`/`4205407` → `N1[all]`, `national_fallback`), e `preferNationalFallback = true` (`national_manual`).
- **Critérios de Aceite:**
  - `npx tsc --noEmit && npm test` passam 100%.

---

### [x] `T07` — Motor Matemático Parte 1: Cálculo Mensal Híbrido, Renormalização e Grupos
- **Dependências:** `T02`, `T05`
- **Spec de referência:** `docs/CALCULATION_SPEC.md` (Seções 1, 2, 3, 6 e 7 — Casos G1 a G4)
- **Arquivos a criar:** `src/domain/calculator.ts`, `src/domain/__tests__/calculator.test.ts`
- **O que implementar:**
  - `getItemRawWeight(item: BasketItem, weightMode: WeightMode): number`
  - `resolveItemMonthlyVariation(params): { variation: number | null; source: 'user_price' | 'ibge' | 'unavailable'; currentPriceBrl?: number; previousPriceBrl?: number }`
  - `calculateMonthlyPersonalIpca(params): MonthlyCalculationResult` retornando:
    - `period`, `personalRate`, `officialLocalRate`, `officialNationalRate`, `deltaVsLocalPp`, `deltaVsNationalPp`
    - `coverageRatio`, `activeItemsCount`, `coveredItemsCount`, `missingItemsCount`
    - `itemResults` (ordenáveis por contribuição), `topVillains` (top 5 maiores contribuições `> 0`), `topReliefs` (top 5 menores contribuições `< 0`)
    - `groupResults` (peso, contribuição em p.p. e variação média de cada grupo presente).
  - Implementar os **Casos Golden G1, G2, G3 e G4** e todos os casos de borda da tabela da Seção 6 em `calculator.test.ts`.
- **Critérios de Aceite:**
  - Todos os testes G1–G4 e casos de borda (cesta vazia, peso zero, tudo `null`, deflação) passam com precisão `toBeCloseTo(expected, 4)`.
  - Zero `NaN` ou `Infinity` possíveis.

---

### [x] `T08` — Motor Matemático Parte 2: Acumulados Compostos (Ano/12M/3M/6M) e Série Histórica
- **Dependências:** `T07`
- **Spec de referência:** `docs/CALCULATION_SPEC.md` (Seções 4 e 7 — Caso G5)
- **Arquivos a editar:** `src/domain/calculator.ts`, `src/domain/__tests__/calculator.test.ts`
- **O que implementar:**
  - `calculateAccumulatedRate(monthlyRates: Array<number | null>): AccumulatedResult` (`rate`, `monthsIncluded`, `expectedMonths`, `isPartial`) usando exclusivamente composição geométrica `∏(1 + r/100) - 1`.
  - `calculatePersonalSeries(params): MonthlyCalculationResult[]` que calcula mês a mês para uma janela de períodos (ex.: últimos 12 meses) e agrega `ytd` e `last12Months` tanto para o Meu IPCA quanto para o IPCA Oficial.
  - Adicionar **Caso Golden G5** (`[1.00, -0.50, 2.00]` → `2.5049%`) + testes com lacunas `null` e lista vazia.
- **Critérios de Aceite:**
  - `npx tsc --noEmit && npm test` passam 100%.

---

## Fase 3 — Persistência Local SQLite (Offline-First)

### [x] `T09` — Cliente SQLite e Migrações Versionadas (v1)
- **Dependências:** `T01`, `T02`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (Seções 1 e 2)
- **Arquivos a criar:** `src/db/client.ts`, `src/db/migrations.ts`
- **O que implementar:**
  - `src/db/client.ts`: singleton `getDatabase(): Promise<SQLite.SQLiteDatabase>` usando `SQLite.openDatabaseAsync('meu_ipca.db')`, executando `PRAGMA foreign_keys = ON;` e chamando `runMigrations(db)` na primeira abertura.
  - `src/db/migrations.ts`: lê `PRAGMA user_version`, aplica a migração v1 (criação das 6 tabelas e índices exatos de `docs/DATABASE_SCHEMA.md`) dentro de `withTransactionAsync` e atualiza `PRAGMA user_version = 1`.
- **Critérios de Aceite:**
  - SQL exatamente compatível com `docs/DATABASE_SCHEMA.md`.
  - Idempotente (executar `runMigrations` duas vezes não falha nem duplica dados).
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T10` — Repositórios de Perfil do Usuário e Cache de Municípios
- **Dependências:** `T09`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (tabelas `user_profile` e `municipalities_cache`)
- **Arquivos a criar:** `src/db/repositories/profileRepository.ts`, `src/db/repositories/municipalityRepository.ts`
- **O que implementar:**
  - `profileRepository.ts`: `getUserProfile()`, `upsertUserProfile(profile)`, `updateWeightMode(mode)`, `markOnboardingCompleted()`.
  - `municipalityRepository.ts`: `getMunicipalitiesByUf(ufSigla)`, `saveMunicipalitiesForUf(ufSigla, items)`, `searchMunicipalitiesByUf(ufSigla, query)`.
- **Critérios de Aceite:**
  - Conversão correta `INTEGER (0/1) <-> boolean`.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T11` — Repositório da Cesta Pessoal (`basketRepository.ts`)
- **Dependências:** `T09`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (tabela `user_basket_items`)
- **Arquivos a criar:** `src/db/repositories/basketRepository.ts`
- **O que implementar:**
  - `getAllBasketItems()`, `getActiveBasketItems()`, `getBasketItemById(id)`
  - `upsertBasketItems(items)` (para salvar seleção em lote no onboarding)
  - `addCatalogItemToBasket(catalogItem, monthlySpendBrl?, importanceLevel?)`
  - `addCustomItemToBasket({ displayName, groupId, unitLabel, monthlySpendBrl, importanceLevel })`
  - `updateBasketItemWeights(id, { monthlySpendBrl?, importanceLevel? })`
  - `setBasketItemActive(id, isActive)` e `deleteBasketItem(id)`.
- **Critérios de Aceite:**
  - Garante que adicionar um item do catálogo já existente na tabela apenas o reativa (`is_active = 1`) em vez de estourar `UNIQUE constraint` em `catalog_item_id`.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T12` — Repositório de Preços Próprios do Usuário (`priceLogRepository.ts`)
- **Dependências:** `T09`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (tabela `user_price_logs`)
- **Arquivos a criar:** `src/db/repositories/priceLogRepository.ts`
- **O que implementar:**
  - `getPriceLogsForItem(basketItemId)` (ordenado por `period DESC`)
  - `getPriceLogsByPeriods(periods: string[])` (retorna mapa/lista para alimentar o `calculator.ts`)
  - `upsertPriceLog({ basketItemId, period, priceBrl, note })` (valida `priceBrl > 0`)
  - `deletePriceLog(id)`.
- **Critérios de Aceite:**
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T13` — Repositórios de Cache IBGE e Metadados de Sync
- **Dependências:** `T09`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (tabelas `ibge_observations` e `sync_metadata`)
- **Arquivos a criar:** `src/db/repositories/ibgeCacheRepository.ts`, `src/db/repositories/syncRepository.ts`
- **O que implementar:**
  - `ibgeCacheRepository.ts`: `saveIbgeObservations(observations[])` (em transação usando `INSERT OR REPLACE`), `getIbgeObservations({ localityLevel, localityCode, variableId, periods })`, `getLatestAvailableCachedPeriod(localityLevel, localityCode)`, `clearIbgeCache()`.
  - `syncRepository.ts`: `getSyncMetadata(syncKey)`, `upsertSyncMetadata(meta)`.
- **Critérios de Aceite:**
  - Inserção em lote de ~1.000 observações roda dentro de transação única (rápida no SQLite).
  - `npx tsc --noEmit` passa com 0 erros.

---

## Fase 4 — Integração API Oficial IBGE & Sincronização

### [x] `T14` — Cliente HTTP IBGE (Agregados v3 Tabela 7060 + Localidades v1)
- **Dependências:** `T02`, `T05`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seção 1)
- **Arquivos a criar:** `src/services/ibgeApi.ts`, `src/services/__tests__/ibgeApi.test.ts`
- **O que implementar:**
  - Helper interno `fetchJsonWithTimeout<T>(url: string, timeoutMs = 15000): Promise<T>` usando `AbortController`.
  - `fetchAvailableIpcaPeriods(): Promise<string[]>` (`GET .../agregados/7060/periodos`)
  - `fetchIpcaMonthlyVariations({ localityParam, c315Codes, periodsParam }): Promise<IbgeObservation[]>` (variável `63`, sempre inclui `7169`, converte todos os valores com `parseIbgeNumericValue`).
  - `fetchIpcaOfficialSummary({ localityParam, periodsParam }): Promise<IbgeObservation[]>` (variáveis `63|69|2265` para `N1[all]` e `localityParam`, categoria `7169`).
  - `fetchMunicipalitiesByUf(ufSigla: string): Promise<Array<{ ibgeCode: string; name: string }>>`.
  - `ibgeApi.test.ts`: testar montagem exata das URLs e parsing do JSON de exemplo da Seção 1.1 (incluindo valores `"-"`, `".."`, `"..."`, `"X"`, e erro HTTP 500/timeout) mockando `global.fetch`.
- **Critérios de Aceite:**
  - Usa exclusivamente `servicodados.ibge.gov.br/api/v3/agregados/7060/...` e `servicodados.ibge.gov.br/api/v1/localidades/...`.
  - `npx tsc --noEmit && npm test` passam 100% offline.

---

### [x] `T15` — Serviço de Sincronização Offline-First (`syncService.ts`)
- **Dependências:** `T10`, `T11`, `T13`, `T14`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (Seção 4)
- **Arquivos a criar:** `src/services/syncService.ts`, `src/services/__tests__/syncService.test.ts`
- **O que implementar:**
  - `syncIpcaDataForProfile(profile: UserProfile, activeItems: BasketItem[], options?: { force?: boolean; months?: number }): Promise<{ synced: boolean; latestPeriod: string | null; fromCache: boolean; error?: string }>`:
    - Checa TTL de 24h em `sync_metadata` se `force !== true` e todos os `c315` ativos já estiverem em cache.
    - Busca os últimos `months` (padrão `13` para cobrir 12M completos + variação) dos códigos `c315` ativos + `7169` na localidade do perfil + `7169` nacional (`N1[all]`).
    - Salva em `ibge_observations` e atualiza `sync_metadata`.
    - Se a rede falhar, NÃO lança exceção fatal: retorna `{ synced: false, fromCache: true, latestPeriod: cachedLatest, error: mensagemAmigavel }`.
  - `ensureMunicipalitiesForUf(ufSigla: string)`: retorna do cache SQLite se já existir; senão tenta API IBGE e salva no cache; se offline, retorna `OFFLINE_FALLBACK_CITIES_BY_UF[ufSigla]`.
- **Critérios de Aceite:**
  - Testes unitários verificam comportamento online, TTL ativo (pula rede) e fallback gracioso offline.
  - `npx tsc --noEmit && npm test` passam 100%.

---

### [x] `T16` — Store Global Zustand (`useAppStore.ts`)
- **Dependências:** `T06`, `T08`, `T10`, `T11`, `T12`, `T13`, `T15`
- **Spec de referência:** `GEMINI.md` (Seções 3 e 5)
- **Arquivos a criar:** `src/store/useAppStore.ts`
- **O que implementar:**
  - Estado reativo centralizado:
    - `isHydrated`, `isSyncing`, `offlineWarning`, `profile`, `basketItems`, `selectedPeriod`, `availablePeriods`, `monthlyResult`, `series12m`, `ytdPersonal`, `ytdOfficial`, `last12mPersonal`, `last12mOfficial`.
  - Ações:
    - `hydrateApp()` (abre DB, carrega perfil, cesta, observações e preços em cache e recalcula imediatamente offline)
    - `syncWithIbge(force?: boolean)`
    - `setSelectedPeriod(period: string)`
    - `saveOnboarding({ ufSigla, ufNome, cityIbgeCode, cityName, items, weightMode })`
    - `updateLocation(ufSigla, ufNome, cityIbgeCode, cityName, preferNationalFallback?)`
    - `setWeightMode(mode: WeightMode)`
    - `toggleCatalogItem(...)`, `addCustomItem(...)`, `updateItemWeights(...)`, `toggleItemActive(...)`, `deleteItem(...)`
    - `saveUserPriceLog(...)`, `deleteUserPriceLog(...)`
    - Helper interno `recomputeMetrics()` que invoca `calculator.ts` de forma síncrona após qualquer mutação.
- **Critérios de Aceite:**
  - Qualquer alteração de peso, item ou preço próprio atualiza `monthlyResult` e `series12m` instantaneamente na UI sem precisar de rede.
  - `npx tsc --noEmit` passa com 0 erros.

---

## Fase 5 — Design System, Navegação e Onboarding

### [x] `T17` — Design Tokens e Componentes UI Base
- **Dependências:** `T01`, `T05`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seções 2 e 4)
- **Arquivos a criar:** `src/theme/tokens.ts`, `src/components/ui/Card.tsx`, `src/components/ui/Button.tsx`, `src/components/ui/InflationBadge.tsx`, `src/components/ui/SearchInput.tsx`, `src/components/ui/EmptyState.tsx`, `src/components/ui/OfflineBanner.tsx`
- **O que implementar:**
  - `tokens.ts` com `colors`, `spacing`, `radius`, `typography` (com `tabular-nums` para números).
  - `InflationBadge`: exibe taxa formatada com cor semântica (`> 0` vermelho `inflationUp`, `< 0` verde `inflationDown`, `0`/`null` neutro).
  - Componentes reutilizáveis acessíveis (`accessibilityLabel`, área de toque mínima `44x44`).
- **Critérios de Aceite:**
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T18` — Root Layout, Gate de Onboarding e Navegação por Abas
- **Dependências:** `T16`, `T17`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 1)
- **Arquivos a criar:** `app/_layout.tsx`, `app/onboarding/_layout.tsx`, `app/(tabs)/_layout.tsx`
- **O que implementar:**
  - `app/_layout.tsx`: chama `hydrateApp()` na inicialização; exibe tela de splash/loading enquanto `!isHydrated`; redireciona automaticamente para `/onboarding` se `!profile || !profile.onboardingCompleted`, ou para `/(tabs)` se completo.
  - Registra rotas modais (`catalog`) e stack (`item/[id]`).
  - `app/(tabs)/_layout.tsx`: 4 abas com ícones `lucide-react-native`: **Resumo**, **Cesta**, **Histórico**, **Ajustes**.
- **Critérios de Aceite:**
  - Navegação tipada sem warnings no Expo Router.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T19` — Onboarding Passo 1: Seleção de Estado (UF) e Cidade
- **Dependências:** `T15`, `T18`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 3.1), `docs/IBGE_API_AND_CATALOG.md` (Seção 2)
- **Arquivos a criar:** `app/onboarding/index.tsx`
- **O que implementar:**
  - Seletor de Estado (27 UFs) + busca instantânea de Cidade (carrega via `ensureMunicipalitiesForUf` com filtro sem acento usando `normalizeSearchText`).
  - Cartão informativo ao vivo chamando `resolveIpcaLocality` mostrando qual série oficial do IBGE será usada (`exact`, `state_proxy` ou `national_fallback`).
  - Botão `"Continuar"` navega para `/onboarding/basket` passando UF e cidade selecionadas (ou salvando em estado temporário de onboarding na store).
- **Critérios de Aceite:**
  - Funciona mesmo sem internet (usa lista de fallback offline).
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T20` — Onboarding Passo 2: Perfis Rápidos e Seleção dos 72 Itens
- **Dependências:** `T04`, `T19`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seções 4 e 5)
- **Arquivos a criar:** `app/onboarding/basket.tsx`
- **O que implementar:**
  - Chips de perfis rápidos no topo (`Essencial` pré-selecionado + `Dirijo carro`, `Transporte público`, `Pago aluguel`, `Tenho pet`, `Filhos/Escola`) que marcam/desmarcam grupos de itens de uma vez.
  - Campo de busca + filtro por grupo (1 a 9) exibindo todos os 72 itens com checkbox.
  - Rodapé fixo mostrando contagem (`"18 itens selecionados"`) e botão `"Definir pesos →"` (habilitado quando `count >= 1`).
- **Critérios de Aceite:**
  - Usuário consegue montar uma cesta em menos de 30 segundos ou personalizar entre todos os 72 itens.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T21` — Onboarding Passo 3: Pesos (R$/mês ou Baixo/Médio/Alto) e Conclusão
- **Dependências:** `T20`
- **Spec de referência:** `docs/CALCULATION_SPEC.md` (Seção 1)
- **Arquivos a criar:** `app/onboarding/weights.tsx`
- **O que implementar:**
  - Seletor segmentado no topo: **`Valor mensal (R$)`** vs **`Nível rápido (Baixo / Médio / Alto)`**.
  - Lista dos itens selecionados no Passo 2 permitindo editar o gasto mensal (`decimal-pad` usando `parseBrlInput`) ou tocar em `Baixo` / `Médio` / `Alto`.
  - Exibe percentual aproximado de cada item na cesta em tempo real.
  - Botão `"Concluir e calcular meu IPCA"`: chama `saveOnboarding`, dispara `syncWithIbge(true)` e redireciona com `router.replace('/(tabs)')`.
- **Critérios de Aceite:**
  - Concluir funciona tanto online quanto offline (se offline, entra no dashboard exibindo aviso e botão para sincronizar depois).
  - `npx tsc --noEmit` passa com 0 erros.

---

## Fase 6 — Telas Principais do MVP Android

### [x] `T22` — Componentes de Domínio e Gráficos SVG Leves
- **Dependências:** `T17`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 3.2)
- **Arquivos a criar:** `src/components/domain/PeriodSelector.tsx`, `src/components/charts/GroupImpactBars.tsx`, `src/components/charts/LineComparisonChart.tsx`
- **O que implementar:**
  - `PeriodSelector`: setas `< Mês/Ano >` + seletor de visão `[Mensal | Ano | 12M]`.
  - `GroupImpactBars`: barras horizontais em View/SVG mostrando contribuição por grupo em `p.p.` (barras vermelhas para positivo, verdes para negativo).
  - `LineComparisonChart`: gráfico de linha simples em `react-native-svg` comparando duas séries (**Meu IPCA** em azul `primary` vs **IPCA Oficial** em cinza tracejado) ao longo dos últimos 12 meses, com rótulos de eixo X/Y legíveis e legenda.
- **Critérios de Aceite:**
  - Renderiza de forma limpa com 0, 1 ou 12 pontos (nunca quebra com `NaN` nas coordenadas SVG).
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T23` — Aba 1: Dashboard (Meu IPCA vs Oficial + Vilões e Alívios)
- **Dependências:** `T16`, `T22`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seções 3.2 e 4)
- **Arquivos a criar:** `app/(tabs)/index.tsx`
- **O que implementar:**
  - Header com cidade/UF, badge de cobertura geográfica e botão de atualizar (mais `RefreshControl` pull-to-refresh).
  - `OfflineBanner` se houver `offlineWarning`.
  - `PeriodSelector` (`Mensal`, `Acumulado no Ano`, `12 Meses`).
  - Hero Card: taxa do **Meu IPCA**, diferença em `p.p.` vs IPCA oficial, comparativo lado a lado (Oficial Regional e Brasil) e indicador de cobertura da cesta (`coverageRatio`).
  - Seção **"O que mais pesou no seu bolso"** (Top 5 vilões) e **"O que aliviou no mês"** (Top 5 alívios), tocáveis para abrir `/item/[id]`.
  - Seção **"Impacto por Grupo"** usando `GroupImpactBars`.
  - Todos os 4 estados obrigatórios (loading, empty, offline, cobertura parcial).
- **Critérios de Aceite:**
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T24` — Aba 2: Minha Cesta e Gerenciamento de Pesos
- **Dependências:** `T16`, `T17`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 3.3)
- **Arquivos a criar:** `src/components/domain/BasketItemRow.tsx`, `app/(tabs)/basket.tsx`
- **O que implementar:**
  - Header com contagem de itens ativos, botão `+ Item` (abre modal `/catalog`), alternador de modo de peso (`R$/mês` vs `Baixo/Médio/Alto`) e total mensal estimado em R$.
  - Busca local + filtro por grupo.
  - Lista agrupada (`SectionList`) mostrando para cada item: nome, peso (R$ ou nível + `%` da cesta), badge de fonte (`IBGE`, `SEU PREÇO`, `CUSTOM`, `SEM DADO`), variação do mês selecionado e atalho para abrir `/item/[id]`.
  - Edição rápida inline ou via modal de peso/pausa do item.
- **Critérios de Aceite:**
  - Alterar modo de peso ou valor atualiza imediatamente os percentuais da lista e o Dashboard.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T25` — Modal do Catálogo Completo (72 Itens + Criar Item Customizado)
- **Dependências:** `T04`, `T16`, `T17`
- **Spec de referência:** `docs/IBGE_API_AND_CATALOG.md` (Seção 4)
- **Arquivos a criar:** `app/catalog.tsx`
- **O que implementar:**
  - Busca instantânea (sem acento, por nome ou tags) + filtro horizontal por grupo (1 a 9) sobre todos os 72 itens do `IPCA_CATALOG`.
  - Indica visualmente quais itens já estão na cesta do usuário, permitindo adicionar ou remover com 1 toque.
  - Seção/botão **"Criar item personalizado"** (para itens que não existem no IBGE, ex.: *Creche de pet*, *Whey protein*): formulário com Nome, Grupo (1–9), Unidade, Gasto mensal ou Nível. Salva com `isCustom = true` e explica que o usuário lançará o preço mês a mês.
  - Ao adicionar novos itens IBGE, dispara sync incremental em segundo plano.
- **Critérios de Aceite:**
  - Todos os 72 itens são pesquisáveis e adicionáveis.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T26` — Tela de Detalhe do Item & Lançamento de Preço Próprio (Modo Híbrido)
- **Dependências:** `T16`, `T17`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 3.4), `docs/CALCULATION_SPEC.md` (Seção 2)
- **Arquivos a criar:** `src/components/domain/PriceLogModal.tsx`, `app/item/[id].tsx`
- **O que implementar:**
  - Exibe nome do item, grupo, unidade, se é item IBGE ou customizado.
  - Editor de peso (`monthlySpendBrl` e `importanceLevel`), switch `Ativo no cálculo` e botão `Remover da cesta` (com confirmação).
  - Cartão **"Meus Preços Pagos"**: permite lançar/editar/excluir o preço pago em R$ para qualquer mês (`YYYYMM`) + nota opcional (ex.: nome do mercado).
  - Tabela de histórico dos últimos 12 meses mostrando lado a lado: `Mês | Meu Preço | Variação Própria | Variação IBGE | Fonte usada no cálculo`.
  - Mensagem educativa clara quando há apenas 1 mês lançado: *"Lance também o mês anterior ou próximo mês para ativar a variação pelo seu preço real."*
- **Critérios de Aceite:**
  - Lançar preço em 2 meses consecutivos altera imediatamente o badge do item para `SEU PREÇO` e recalcula o Dashboard.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T27` — Aba 3: Histórico e Evolução 12 Meses
- **Dependências:** `T16`, `T22`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 1)
- **Arquivos a criar:** `app/(tabs)/history.tsx`
- **O que implementar:**
  - Cards de resumo acumulado: **Acumulado 12M** (Meu IPCA vs Oficial Regional vs Brasil) e **Acumulado no Ano (YTD)**.
  - Gráfico `LineComparisonChart` comparando mês a mês os últimos 12 períodos.
  - Tabela/lista mensal (do mês mais recente ao mais antigo) com: `Mês | Meu IPCA | Oficial | Diferença (p.p.)`. Tocar em um mês seleciona esse período e navega para o Dashboard (`/(tabs)`) para inspecionar os detalhes daquele mês.
- **Critérios de Aceite:**
  - Valores acumulados usam exclusivamente `calculateAccumulatedRate` (composto).
  - `npx tsc --noEmit` passa com 0 erros.

---

## Fase 7 — Backup Local, Ajustes, Polimento Android e Release

### [x] `T28` — Serviço de Exportação e Importação de Backup JSON Local
- **Dependências:** `T10`, `T11`, `T12`
- **Spec de referência:** `docs/DATABASE_SCHEMA.md` (Seção 4)
- **Arquivos a criar:** `src/services/backupService.ts`, `src/services/__tests__/backupService.test.ts`
- **O que implementar:**
  - `buildBackupPayload()`: serializa `{ schemaVersion: 1, exportedAt, profile, basketItems, priceLogs }`.
  - `validateBackupPayload(raw: unknown)`: validação estrita de schema (sem confiar cegamente em JSON externo).
  - `exportBackupToFile()`: escreve JSON em `FileSystem.cacheDirectory` e abre compartilhamento Android via `expo-sharing`.
  - `importBackupFromJson(jsonString: string)`: valida e restaura no SQLite dentro de transação.
  - Testes unitários cobrindo serialização, round-trip válido e rejeição de JSON corrompido/versão inválida.
- **Critérios de Aceite:**
  - `npx tsc --noEmit && npm test` passam 100%.

---

### [x] `T29` — Aba 4: Ajustes (Localidade, Sincronização, Backup e Sobre)
- **Dependências:** `T16`, `T19`, `T28`
- **Spec de referência:** `docs/UI_ARCHITECTURE.md` (Seção 1)
- **Arquivos a criar:** `app/(tabs)/settings.tsx`
- **O que implementar:**
  - **Localização:** exibir Estado/Cidade atual + referência IBGE ativa + botão para trocar Estado/Cidade + switch `"Usar sempre média Brasil (N1)"`.
  - **Preferência de Cálculo:** alternar modo de peso padrão (`R$/mês` vs `Baixo/Médio/Alto`).
  - **Dados do IBGE:** mostrar data/hora da última sincronização, último mês disponível no cache, botão `"Atualizar dados do IBGE agora"` e `"Limpar cache IBGE"`.
  - **Backup Local:** botões `"Exportar backup (.json)"` e `"Importar backup (.json)"` (via `expo-document-picker`).
  - **Sobre & Metodologia:** explicação curta da fórmula ponderada, fonte oficial IBGE (Tabela 7060) e aviso de independência.
- **Critérios de Aceite:**
  - Trocar de cidade atualiza a localidade IBGE, dispara sync e recalcula o Dashboard corretamente.
  - `npx tsc --noEmit` passa com 0 erros.

---

### [x] `T30` — Polimento Android, Acessibilidade e Checklist Final de Release MVP
- **Dependências:** `T23` – `T29`
- **Spec de referência:** `GEMINI.md`, `docs/UI_ARCHITECTURE.md`
- **Arquivos a revisar/ajustar:** `app.json`, telas em `app/`, `README.md`
- **O que implementar:**
  - Verificar `SafeAreaView` / `edges` e teclado (`KeyboardAvoidingView`) em todas as telas com input numérico no Android.
  - Verificar que nenhuma tela dá overflow em telas pequenas (`360dp` de largura) ou com fontes grandes do sistema Android.
  - Revisar `app.json` (permissions Android mínimas — apenas `INTERNET`; adaptive icon; splash screen; `userInterfaceStyle`).
  - Rodar checklist completo de qualidade:
    - `npx tsc --noEmit` (0 erros)
    - `npm test` (100% passando offline)
    - Fluxo completo testado no Android (Onboarding → Dashboard → Adicionar item do catálogo → Criar item customizado → Lançar preço em 2 meses → Ver gráfico 12M → Ativar modo avião e abrir o app offline → Exportar/Importar backup).
- **Critérios de Aceite:**
  - Todos os itens do checklist validados e documentados no log abaixo.

---

## Backlog Pós-MVP (Não implementar durante o MVP v1.0)

Ideias mapeadas para versões futuras (`v1.1+`):
- Notificação local mensal (por volta do dia 11) avisando *"Saiu o IPCA de {Mês}! Veja como ficou o seu bolso."*
- Comparativo educativo *"Peso na sua cesta vs Peso oficial do IBGE (variável 66)"*.
- Múltiplas cestas/perfis (ex.: *"Pessoal"*, *"Casa da família"*, *"Simulação mudança de cidade"*).
- Tema escuro (Dark Mode) nativo seguindo preferência do Android.
- Leitura assistida de nota fiscal (NFC-e via QR Code) para preencher preços próprios automaticamente.
- Versão iOS (aproveitando a base React Native + Expo já pronta).

---

## Log de Handoff entre Sessões (Preencher ao Concluir Cada Tarefa)

> Formato sugerido: `- [YYYY-MM-DD] TXX concluída — observações curtas para a próxima tarefa.`

- [2026-12-27] `T01` concluída — Expo SDK 58 (`expo@58.1.5`, `react@19.3.0`, `react-native@0.88.2`), `typescript@6.x` fixado por compatibilidade com `ts-jest`, alias `@/*` configurado apontando para `./src/*` em `tsconfig.json` (sem `baseUrl`, padrão TS 6) e `jest.config.js`. Próximas tarefas desbloqueadas: `T02` e `T05`.
- [2026-12-27] `T02` concluída — Contratos estritos criados em `src/types/domain.ts` e `src/types/ibge.ts` (zero `any`), incluindo tipos auxiliares `BrazilState`, `StarterProfile`, `Municipality` e `SyncMetadata`. Próximas tarefas desbloqueadas: `T03`, `T05` e `T09`.
- [2026-12-27] `T03` concluída — `src/data/brazilStates.ts` (27 UFs, 16 áreas oficiais IBGE: 10 `N7` + 6 `N6`, capitais + cidades extras offline) e `src/data/ipcaGroups.ts` (`IPCA_GENERAL_CODE = '7169'`, 9 grupos oficiais + `getIpcaGroupById`), validados por `src/data/__tests__/brazilStatesAndGroups.test.ts`. Próximas tarefas desbloqueadas: `T04` e `T06`.
- [2026-12-27] `T04` concluída — `src/data/ipcaCatalog.ts` (72 itens com correspondência exata 1:1 com `docs/IBGE_API_AND_CATALOG.md`, tags de busca e helpers `getCatalogItemById`/`getCatalogItemsByGroup`) e `src/data/starterProfiles.ts` (6 perfis de onboarding + `getItemIdsForStarterProfiles`), validados por `src/data/__tests__/ipcaCatalog.test.ts`. Próximas tarefas desbloqueadas: `T05` e `T06`.
- [2026-12-27] `T05` concluída (Fase 1 concluída!) — `src/utils/periods.ts`, `src/utils/formatters.ts` (independente de ICU, compatível com Hermes Android e Node) e `src/utils/ibgeParser.ts`, validados por `src/domain/__tests__/utils.test.ts`. Próxima fase desbloqueada: Fase 2 (`T06`, `T07`).
- [2026-12-27] `T06` concluída — `src/domain/localityResolver.ts` (`resolveIpcaLocality`) implementado e validado com 6 testes cobrindo `N7` (`exact`/`state_proxy`), `N6` (`exact`/`state_proxy`), `national_fallback` e `national_manual`. Próxima tarefa desbloqueada: `T07`.
- [2026-12-27] `T07` concluída — `src/domain/calculator.ts` (`getItemRawWeight`, `resolveItemMonthlyVariation`, `calculateMonthlyPersonalIpca`, helpers `buildPriceLogKey`/`buildIbgeVariationKey`) validado com os Golden Cases G1–G4 e casos de borda em `src/domain/__tests__/calculator.test.ts`. Próxima tarefa desbloqueada: `T08`.
- [2026-12-27] `T08` concluída (Fase 2 concluída!) — `calculateAccumulatedRate` (composição geométrica) e `calculatePersonalSeries` (YTD + 12M pessoal/local/nacional) adicionados em `src/domain/calculator.ts` e validados com o Golden Case G5 (`2.5049%`) + testes de lacunas. Próxima fase desbloqueada: Fase 3 (`T09` — SQLite).
- [2026-12-27] `T09` concluída — `src/db/client.ts` (singleton `getDatabase()` com `PRAGMA foreign_keys = ON`) e `src/db/migrations.ts` (`MIGRATION_V1_SQL` com as 6 tabelas + índices e `PRAGMA user_version = 1` idempotente), validados por `src/db/__tests__/migrations.test.ts`. Próximas tarefas desbloqueadas: `T10`, `T11`, `T12` e `T13`.
- [2026-12-27] `T10` concluída — `src/db/repositories/profileRepository.ts` (`getUserProfile`, `upsertUserProfile`, `updateWeightMode`, `markOnboardingCompleted`) e `src/db/repositories/municipalityRepository.ts` (`getMunicipalitiesByUf`, `saveMunicipalitiesForUf`, `searchMunicipalitiesByUf`) implementados com mapeamento `INTEGER (0/1) <-> boolean` e busca normalizada sem acentos. Próxima tarefa: `T11`.
- [2026-12-27] `T11` concluída — `src/db/repositories/basketRepository.ts` implementado com todas as operações CRUD da cesta (`getAllBasketItems`, `getActiveBasketItems`, `getBasketItemById`, `upsertBasketItems`, `addCatalogItemToBasket` com `ON CONFLICT(catalog_item_id)` reativando itens pausados, `addCustomItemToBasket`, `updateBasketItemWeights`, `setBasketItemActive`, `deleteBasketItem`). Próxima tarefa: `T12`.
- [2026-12-27] `T12` concluída — `src/db/repositories/priceLogRepository.ts` implementado (`getAllPriceLogs`, `getPriceLogsForItem`, `getPriceLogsByPeriods`, `upsertPriceLog`, `upsertPriceLogs`, `deletePriceLog`) com validação de período `YYYYMM` e `priceBrl > 0`. Próxima tarefa: `T13`.
- [2026-12-27] `T13` concluída (Fase 3 concluída!) — `src/db/repositories/ibgeCacheRepository.ts` (`saveIbgeObservations` em transação única, `getIbgeObservations`, `getLatestAvailableCachedPeriod`, `getAvailableCachedPeriods`, `clearIbgeCache`) e `src/db/repositories/syncRepository.ts` (`getSyncMetadata`, `upsertSyncMetadata`, `deleteSyncMetadata`, `clearSyncMetadata`) implementados. Próxima fase desbloqueada: Fase 4 (`T14` — Cliente HTTP IBGE v3).
- [2026-12-27] `T14` concluída — `src/services/ibgeApi.ts` (`fetchAvailableIpcaPeriods`, `fetchIpcaMonthlyVariations`, `fetchIpcaOfficialSummary`, `fetchMunicipalitiesByUf`, `IbgeApiError`) usando exclusivamente API v3 de Agregados (`7060`) + Localidades v1 com timeout via `AbortController` (15s), validado 100% offline em `src/services/__tests__/ibgeApi.test.ts`. Próxima tarefa desbloqueada: `T15`.
- [2026-12-27] `T15` concluída — `src/services/syncService.ts` (`syncIpcaDataForProfile` com TTL 24h, checagem de novos códigos `c315` e fallback gracioso offline + `ensureMunicipalitiesForUf` com cache SQLite e fallback `OFFLINE_FALLBACK_CITIES_BY_UF`), validado em `src/services/__tests__/syncService.test.ts`. Próxima tarefa desbloqueada: `T16` (`useAppStore.ts`).
- [2026-12-27] `T16` concluída (Fase 4 concluída!) — `src/store/useAppStore.ts` implementado conectando todos os repositórios SQLite, `syncService`, `calculator.ts` (recálculo síncrono em cada mutação) e estado de rascunho `onboardingDraft` para os 3 passos do onboarding. Próxima fase desbloqueada: Fase 5 (`T17` — Design System e componentes UI base).
- [2026-12-27] `T17` concluída — `src/theme/tokens.ts` (`colors`, `spacing`, `radius`, `typography` com `tabular-nums`) e 6 componentes base em `src/components/ui/` (`Card`, `Button`, `InflationBadge` com semântica `+` vermelho / `-` verde, `SearchInput`, `EmptyState`, `OfflineBanner`). Próxima tarefa desbloqueada: `T18` (Root Layout + Gate de Onboarding + Abas).
- [2026-12-27] `T18` concluída — `app/_layout.tsx` (SafeAreaProvider, `hydrateApp()`, gate `/onboarding` <-> `/(tabs)`, sync automático em background e rotas `catalog` modal + `item/[id]`), `app/onboarding/_layout.tsx` e `app/(tabs)/_layout.tsx` (4 abas: Resumo, Cesta, Histórico, Ajustes). Próxima tarefa desbloqueada: `T19` (Onboarding Passo 1: UF e Cidade).
- [2026-12-27] `T19`–`T21` concluídas (Fase 5 concluída!) — Fluxo completo de onboarding implementado em `app/onboarding/index.tsx` (27 UFs + busca de cidades offline/online + cartão `resolveIpcaLocality`), `app/onboarding/basket.tsx` (6 perfis rápidos + busca + filtro por grupo + 72 itens) e `app/onboarding/weights.tsx` (modo R$/mês com `decimal-pad` ou Baixo/Médio/Alto + percentual ao vivo + `saveOnboarding` e sync não-bloqueante). Próxima fase desbloqueada: Fase 6 (`T22` — Componentes de domínio e gráficos SVG).
- [2026-12-27] `T22`–`T23` concluídas — `PeriodSelector`, `GroupImpactBars`, `LineComparisonChart` (SVG seguro para 0/1/12 pontos) e Aba 1 Dashboard (`app/(tabs)/index.tsx`) com Hero Card, comparativo regional/Brasil, Top 5 Vilões/Alívios, impacto por grupo e os 4 estados obrigatórios. Próximas tarefas: `T24`–`T27`.
- [2026-12-27] `T24`–`T27` concluídas (Fase 6 concluída!) — Implementados `BasketItemRow` + Aba Cesta (`app/(tabs)/basket.tsx`), Modal Catálogo com 72 itens + criação de item personalizado (`app/catalog.tsx`), `PriceLogModal` + Detalhe do Item híbrido (`app/item/[id].tsx`) e Aba Histórico 12M (`app/(tabs)/history.tsx`). Próxima e última fase: Fase 7 (`T28`–`T30`).
- [2026-12-27] `T28`–`T30` concluídas (**MVP v1.0 100% concluído!**) — `src/services/backupService.ts` (API moderna `expo-file-system` `File`/`Paths` + validação estrita + restore transacional) + testes em `backupService.test.ts`, Aba Ajustes (`app/(tabs)/settings.tsx`), e polimento Android em `app.json` (permissão mínima `INTERNET`, `edgeToEdgeEnabled`, `splash`). Auditoria final aprovada: `npx tsc --noEmit` (0 erros), `npm test` (47/47 testes em 10 suítes offline), zero `any`, zero `apisidra` legado e zero `db.transaction` legado.
