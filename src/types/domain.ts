export type IbgeLocalityLevel = 'N1' | 'N6' | 'N7';

export type LocalityMatchType =
  | 'exact'
  | 'state_proxy'
  | 'national_fallback'
  | 'national_manual';

export type WeightMode = 'currency' | 'level';

export type ImportanceLevel = 1 | 2 | 3;

export type IpcaGroupId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type IbgeVariableId = '63' | '69' | '2265' | '66';

export type VariationSource = 'user_price' | 'ibge' | 'unavailable';

export type StarterProfileId =
  | 'essencial'
  | 'motorista'
  | 'transporte_publico'
  | 'aluguel'
  | 'pet'
  | 'familia_criancas';

export type SyncStatus = 'success' | 'error';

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
  groupId: IpcaGroupId;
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
  variableId: IbgeVariableId;
  period: string; // 'YYYYMM'
  value: number | null;
  fetchedAt: string;
}

export interface Municipality {
  ibgeCode: string;
  ufSigla: string;
  name: string;
  nameNormalized: string;
  fetchedAt?: string;
}

export interface SyncMetadata {
  syncKey: string;
  lastSyncedAt: string;
  latestPeriod: string | null;
  status: SyncStatus;
  errorMessage: string | null;
}

export interface IpcaGroup {
  id: IpcaGroupId;
  ibgeCode: string;
  name: string;
  shortName: string;
  color: string;
  iconName: string;
}

export interface CatalogItem {
  id: string;
  ibgeCode: string;
  ibgeOfficialName: string;
  displayName: string;
  groupId: IpcaGroupId;
  defaultUnit: string;
  tags: readonly string[];
  starterProfiles: readonly StarterProfileId[];
}

export interface StarterProfile {
  id: StarterProfileId;
  label: string;
  description: string;
  defaultSelected: boolean;
  itemIds: readonly string[];
}

export interface BrazilStateIpcaArea {
  level: 'N6' | 'N7';
  code: string;
  label: string;
}

export interface BrazilState {
  sigla: string;
  nome: string;
  ibgeUfCode: string;
  capitalName: string;
  capitalIbgeCode: string;
  ipcaArea?: BrazilStateIpcaArea;
}

export interface ResolvedLocality {
  level: IbgeLocalityLevel;
  code: string;
  queryParam: string;
  label: string;
  matchType: LocalityMatchType;
  explanationText: string;
}

export interface ItemCalculationResult {
  basketItemId: string;
  displayName: string;
  groupId: IpcaGroupId;
  ibgeCode: string | null;
  isCustom: boolean;
  rawWeight: number;
  normalizedWeight: number;
  variation: number | null;
  contributionPp: number | null;
  source: VariationSource;
  currentPriceBrl?: number;
  previousPriceBrl?: number;
}

export interface GroupCalculationResult {
  groupId: IpcaGroupId;
  weightShare: number;
  contributionPp: number;
  averageVariation: number;
  itemsCount: number;
}

export interface MonthlyCalculationResult {
  period: string;
  personalRate: number | null;
  officialLocalRate: number | null;
  officialNationalRate: number | null;
  deltaVsLocalPp: number | null;
  deltaVsNationalPp: number | null;
  coverageRatio: number;
  activeItemsCount: number;
  coveredItemsCount: number;
  missingItemsCount: number;
  itemResults: ItemCalculationResult[];
  topVillains: ItemCalculationResult[];
  topReliefs: ItemCalculationResult[];
  groupResults: GroupCalculationResult[];
}

export interface AccumulatedResult {
  rate: number | null;
  monthsIncluded: number;
  expectedMonths: number;
  isPartial: boolean;
}
