import { create } from 'zustand';

import { IPCA_GENERAL_CODE } from '@/data/ipcaGroups';
import { getDatabase } from '@/db/client';
import {
  addCatalogItemToBasket,
  addCustomItemToBasket,
  deleteBasketItem,
  getAllBasketItems,
  setBasketItemActive,
  updateBasketItemWeights,
  upsertBasketItems,
  type AddCustomItemInput,
  type UpdateBasketItemWeightsInput,
  type UpsertBasketItemInput,
} from '@/db/repositories/basketRepository';
import {
  clearIbgeCache,
  getAvailableCachedPeriods,
  getIbgeObservations,
} from '@/db/repositories/ibgeCacheRepository';
import {
  deletePriceLog,
  getAllPriceLogs,
  upsertPriceLog,
  type UpsertPriceLogInput,
} from '@/db/repositories/priceLogRepository';
import {
  getUserProfile,
  updateWeightMode,
  upsertUserProfile,
} from '@/db/repositories/profileRepository';
import {
  clearSyncMetadata,
  getSyncMetadata,
} from '@/db/repositories/syncRepository';
import {
  buildIbgeVariationKey,
  calculatePersonalSeries,
} from '@/domain/calculator';
import { resolveIpcaLocality } from '@/domain/localityResolver';
import {
  buildLocalitySyncKey,
  syncIpcaDataForProfile,
} from '@/services/syncService';
import type {
  AccumulatedResult,
  BasketItem,
  CatalogItem,
  IbgeObservation,
  ImportanceLevel,
  MonthlyCalculationResult,
  StarterProfileId,
  UserPriceLog,
  UserProfile,
  WeightMode,
} from '@/types/domain';
import { generatePeriodRange } from '@/utils/periods';

export interface OnboardingItemWeightDraft {
  monthlySpendBrl: number;
  importanceLevel: ImportanceLevel;
}

export interface OnboardingDraft {
  ufSigla: string;
  ufNome: string;
  cityIbgeCode: string;
  cityName: string;
  selectedProfileIds: StarterProfileId[];
  selectedCatalogIds: string[];
  weightMode: WeightMode;
  weightsByItemId: Record<string, OnboardingItemWeightDraft>;
}

export interface SaveOnboardingInput {
  ufSigla: string;
  ufNome: string;
  cityIbgeCode: string;
  cityName: string;
  items: UpsertBasketItemInput[];
  weightMode: WeightMode;
  preferNationalFallback?: boolean;
}

interface ComputedMetricsSlice {
  selectedPeriod: string | null;
  monthlyResult: MonthlyCalculationResult | null;
  series12m: MonthlyCalculationResult[];
  ytdPersonal: AccumulatedResult | null;
  ytdOfficialLocal: AccumulatedResult | null;
  ytdOfficialNational: AccumulatedResult | null;
  last12mPersonal: AccumulatedResult | null;
  last12mOfficialLocal: AccumulatedResult | null;
  last12mOfficialNational: AccumulatedResult | null;
}

export interface AppState extends ComputedMetricsSlice {
  isHydrated: boolean;
  isSyncing: boolean;
  offlineWarning: string | null;
  lastSyncedAt: string | null;
  profile: UserProfile | null;
  basketItems: BasketItem[];
  priceLogs: UserPriceLog[];
  localIbgeMap: Map<string, number | null>;
  nationalIbgeMap: Map<string, number | null>;
  availablePeriods: string[];
  onboardingDraft: OnboardingDraft;

  hydrateApp: () => Promise<void>;
  syncWithIbge: (force?: boolean) => Promise<void>;
  setSelectedPeriod: (period: string) => void;
  setOnboardingDraft: (patch: Partial<OnboardingDraft>) => void;
  resetOnboardingDraft: () => void;
  saveOnboarding: (input: SaveOnboardingInput) => Promise<void>;
  updateLocation: (
    ufSigla: string,
    ufNome: string,
    cityIbgeCode: string,
    cityName: string,
    preferNationalFallback?: boolean,
  ) => Promise<void>;
  setWeightMode: (mode: WeightMode) => Promise<void>;
  toggleCatalogItem: (catalogItem: CatalogItem) => Promise<void>;
  addCustomItem: (input: AddCustomItemInput) => Promise<BasketItem>;
  updateItemWeights: (
    id: string,
    weights: UpdateBasketItemWeightsInput,
  ) => Promise<void>;
  toggleItemActive: (id: string, isActive: boolean) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  saveUserPriceLog: (input: UpsertPriceLogInput) => Promise<UserPriceLog>;
  deleteUserPriceLog: (id: string) => Promise<void>;
  clearCachedIbgeData: () => Promise<void>;
}

const INITIAL_ONBOARDING_DRAFT: OnboardingDraft = {
  ufSigla: 'SP',
  ufNome: 'São Paulo',
  cityIbgeCode: '3550308',
  cityName: 'São Paulo',
  selectedProfileIds: ['essencial'],
  selectedCatalogIds: [],
  weightMode: 'currency',
  weightsByItemId: {},
};

const EMPTY_COMPUTED_METRICS: ComputedMetricsSlice = {
  selectedPeriod: null,
  monthlyResult: null,
  series12m: [],
  ytdPersonal: null,
  ytdOfficialLocal: null,
  ytdOfficialNational: null,
  last12mPersonal: null,
  last12mOfficialLocal: null,
  last12mOfficialNational: null,
};

function indexObservations(
  observations: readonly IbgeObservation[],
): Map<string, number | null> {
  const map = new Map<string, number | null>();
  for (const obs of observations) {
    map.set(buildIbgeVariationKey(obs.c315Code, obs.period), obs.value);
  }
  return map;
}

function getLatestPriceLogPeriod(priceLogs: readonly UserPriceLog[]): string | null {
  let latest: string | null = null;
  for (const log of priceLogs) {
    if (latest === null || log.period > latest) {
      latest = log.period;
    }
  }
  return latest;
}

function recomputeMetrics(params: {
  profile: UserProfile | null;
  basketItems: readonly BasketItem[];
  priceLogs: readonly UserPriceLog[];
  localIbgeMap: ReadonlyMap<string, number | null>;
  nationalIbgeMap: ReadonlyMap<string, number | null>;
  availablePeriods: readonly string[];
  selectedPeriod: string | null;
}): ComputedMetricsSlice {
  const {
    profile,
    basketItems,
    priceLogs,
    localIbgeMap,
    nationalIbgeMap,
    availablePeriods,
    selectedPeriod,
  } = params;

  if (!profile) {
    return EMPTY_COMPUTED_METRICS;
  }

  const latestCached = availablePeriods[availablePeriods.length - 1] ?? null;
  const fallbackPeriod = latestCached ?? getLatestPriceLogPeriod(priceLogs);
  const effectivePeriod =
    selectedPeriod &&
    (availablePeriods.length === 0 || availablePeriods.includes(selectedPeriod))
      ? selectedPeriod
      : fallbackPeriod;

  if (!effectivePeriod) {
    return EMPTY_COMPUTED_METRICS;
  }

  const windowPeriods = generatePeriodRange(effectivePeriod, 12);
  const aggregation = calculatePersonalSeries({
    periods: windowPeriods,
    basketItems,
    weightMode: profile.weightMode,
    priceLogs,
    ibgeLocalVariationsByKey: localIbgeMap,
    ibgeNationalVariationsByKey: nationalIbgeMap,
  });

  const monthlyResult =
    aggregation.monthlyResults[aggregation.monthlyResults.length - 1] ?? null;

  return {
    selectedPeriod: effectivePeriod,
    monthlyResult,
    series12m: aggregation.monthlyResults,
    ytdPersonal: aggregation.ytd.personal,
    ytdOfficialLocal: aggregation.ytd.officialLocal,
    ytdOfficialNational: aggregation.ytd.officialNational,
    last12mPersonal: aggregation.last12Months.personal,
    last12mOfficialLocal: aggregation.last12Months.officialLocal,
    last12mOfficialNational: aggregation.last12Months.officialNational,
  };
}

async function loadIbgeMapsForProfile(profile: UserProfile): Promise<{
  localIbgeMap: Map<string, number | null>;
  nationalIbgeMap: Map<string, number | null>;
  availablePeriods: string[];
  lastSyncedAt: string | null;
}> {
  const [localObs, nationalObs, availablePeriods, syncMeta] = await Promise.all([
    getIbgeObservations({
      localityLevel: profile.ibgeLocalityLevel,
      localityCode: profile.ibgeLocalityCode,
      variableId: '63',
    }),
    getIbgeObservations({
      localityLevel: 'N1',
      localityCode: '1',
      variableId: '63',
      c315Codes: [IPCA_GENERAL_CODE],
    }),
    getAvailableCachedPeriods(
      profile.ibgeLocalityLevel,
      profile.ibgeLocalityCode,
    ),
    getSyncMetadata(
      buildLocalitySyncKey(profile.ibgeLocalityLevel, profile.ibgeLocalityCode),
    ),
  ]);

  return {
    localIbgeMap: indexObservations(localObs),
    nationalIbgeMap: indexObservations(nationalObs),
    availablePeriods,
    lastSyncedAt: syncMeta?.lastSyncedAt ?? null,
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  isHydrated: false,
  isSyncing: false,
  offlineWarning: null,
  lastSyncedAt: null,
  profile: null,
  basketItems: [],
  priceLogs: [],
  localIbgeMap: new Map(),
  nationalIbgeMap: new Map(),
  availablePeriods: [],
  onboardingDraft: INITIAL_ONBOARDING_DRAFT,
  ...EMPTY_COMPUTED_METRICS,

  hydrateApp: async () => {
    await getDatabase();
    const [profile, basketItems, priceLogs] = await Promise.all([
      getUserProfile(),
      getAllBasketItems(),
      getAllPriceLogs(),
    ]);

    if (!profile) {
      set({
        isHydrated: true,
        profile: null,
        basketItems,
        priceLogs,
        localIbgeMap: new Map(),
        nationalIbgeMap: new Map(),
        availablePeriods: [],
        lastSyncedAt: null,
        ...EMPTY_COMPUTED_METRICS,
      });
      return;
    }

    const { localIbgeMap, nationalIbgeMap, availablePeriods, lastSyncedAt } =
      await loadIbgeMapsForProfile(profile);

    const metrics = recomputeMetrics({
      profile,
      basketItems,
      priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      selectedPeriod: get().selectedPeriod,
    });

    set({
      isHydrated: true,
      profile,
      basketItems,
      priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      lastSyncedAt,
      ...metrics,
    });
  },

  syncWithIbge: async (force = false) => {
    const { profile, basketItems } = get();
    if (!profile) {
      return;
    }

    set({ isSyncing: true });
    try {
      const result = await syncIpcaDataForProfile(profile, basketItems, {
        force,
      });

      const { localIbgeMap, nationalIbgeMap, availablePeriods, lastSyncedAt } =
        await loadIbgeMapsForProfile(profile);

      const currentSelected = get().selectedPeriod;
      const nextSelected =
        currentSelected && availablePeriods.includes(currentSelected)
          ? currentSelected
          : result.latestPeriod ??
            availablePeriods[availablePeriods.length - 1] ??
            null;

      const metrics = recomputeMetrics({
        profile,
        basketItems: get().basketItems,
        priceLogs: get().priceLogs,
        localIbgeMap,
        nationalIbgeMap,
        availablePeriods,
        selectedPeriod: nextSelected,
      });

      set({
        isSyncing: false,
        offlineWarning: result.error ?? null,
        lastSyncedAt,
        localIbgeMap,
        nationalIbgeMap,
        availablePeriods,
        ...metrics,
      });
    } catch {
      set({
        isSyncing: false,
        offlineWarning:
          'Não foi possível sincronizar com o IBGE. Exibindo dados em cache.',
      });
    }
  },

  setSelectedPeriod: (period: string) => {
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems: state.basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: period,
    });
    set(metrics);
  },

  setOnboardingDraft: (patch) => {
    set((state) => ({
      onboardingDraft: {
        ...state.onboardingDraft,
        ...patch,
      },
    }));
  },

  resetOnboardingDraft: () => {
    set({ onboardingDraft: INITIAL_ONBOARDING_DRAFT });
  },

  saveOnboarding: async (input) => {
    const resolved = resolveIpcaLocality(
      input.ufSigla,
      input.cityIbgeCode,
      input.preferNationalFallback ?? false,
    );

    const profile = await upsertUserProfile({
      ufSigla: input.ufSigla.trim().toUpperCase(),
      ufNome: input.ufNome.trim(),
      cityIbgeCode: input.cityIbgeCode.trim(),
      cityName: input.cityName.trim(),
      ibgeLocalityLevel: resolved.level,
      ibgeLocalityCode: resolved.code,
      ibgeLocalityLabel: resolved.label,
      ibgeMatchType: resolved.matchType,
      preferNationalFallback: input.preferNationalFallback ?? false,
      weightMode: input.weightMode,
      onboardingCompleted: true,
    });

    await upsertBasketItems(input.items);
    const [basketItems, priceLogs] = await Promise.all([
      getAllBasketItems(),
      getAllPriceLogs(),
    ]);

    const { localIbgeMap, nationalIbgeMap, availablePeriods, lastSyncedAt } =
      await loadIbgeMapsForProfile(profile);

    const metrics = recomputeMetrics({
      profile,
      basketItems,
      priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      selectedPeriod: null,
    });

    set({
      isHydrated: true,
      profile,
      basketItems,
      priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      lastSyncedAt,
      ...metrics,
    });
  },

  updateLocation: async (
    ufSigla,
    ufNome,
    cityIbgeCode,
    cityName,
    preferNationalFallback = false,
  ) => {
    const current = get().profile;
    const resolved = resolveIpcaLocality(
      ufSigla,
      cityIbgeCode,
      preferNationalFallback,
    );

    const profile = await upsertUserProfile({
      ufSigla: ufSigla.trim().toUpperCase(),
      ufNome: ufNome.trim(),
      cityIbgeCode: cityIbgeCode.trim(),
      cityName: cityName.trim(),
      ibgeLocalityLevel: resolved.level,
      ibgeLocalityCode: resolved.code,
      ibgeLocalityLabel: resolved.label,
      ibgeMatchType: resolved.matchType,
      preferNationalFallback,
      weightMode: current?.weightMode ?? 'currency',
      onboardingCompleted: current?.onboardingCompleted ?? true,
    });

    const { localIbgeMap, nationalIbgeMap, availablePeriods, lastSyncedAt } =
      await loadIbgeMapsForProfile(profile);

    const metrics = recomputeMetrics({
      profile,
      basketItems: get().basketItems,
      priceLogs: get().priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      selectedPeriod: get().selectedPeriod,
    });

    set({
      profile,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods,
      lastSyncedAt,
      ...metrics,
    });
  },

  setWeightMode: async (mode) => {
    const current = get().profile;
    if (!current) {
      return;
    }

    await updateWeightMode(mode);
    const updatedProfile: UserProfile = {
      ...current,
      weightMode: mode,
      updatedAt: new Date().toISOString(),
    };

    const state = get();
    const metrics = recomputeMetrics({
      profile: updatedProfile,
      basketItems: state.basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({
      profile: updatedProfile,
      ...metrics,
    });
  },

  toggleCatalogItem: async (catalogItem) => {
    const existing = get().basketItems.find(
      (item) => item.catalogItemId === catalogItem.id,
    );

    if (existing && existing.isActive) {
      await setBasketItemActive(existing.id, false);
    } else {
      await addCatalogItemToBasket(catalogItem);
    }

    const basketItems = await getAllBasketItems();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ basketItems, ...metrics });
  },

  addCustomItem: async (input) => {
    const created = await addCustomItemToBasket(input);
    const basketItems = await getAllBasketItems();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ basketItems, ...metrics });
    return created;
  },

  updateItemWeights: async (id, weights) => {
    await updateBasketItemWeights(id, weights);
    const basketItems = await getAllBasketItems();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ basketItems, ...metrics });
  },

  toggleItemActive: async (id, isActive) => {
    await setBasketItemActive(id, isActive);
    const basketItems = await getAllBasketItems();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ basketItems, ...metrics });
  },

  deleteItem: async (id) => {
    await deleteBasketItem(id);
    const [basketItems, priceLogs] = await Promise.all([
      getAllBasketItems(),
      getAllPriceLogs(),
    ]);
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems,
      priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ basketItems, priceLogs, ...metrics });
  },

  saveUserPriceLog: async (input) => {
    const saved = await upsertPriceLog(input);
    const priceLogs = await getAllPriceLogs();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems: state.basketItems,
      priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ priceLogs, ...metrics });
    return saved;
  },

  deleteUserPriceLog: async (id) => {
    await deletePriceLog(id);
    const priceLogs = await getAllPriceLogs();
    const state = get();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems: state.basketItems,
      priceLogs,
      localIbgeMap: state.localIbgeMap,
      nationalIbgeMap: state.nationalIbgeMap,
      availablePeriods: state.availablePeriods,
      selectedPeriod: state.selectedPeriod,
    });

    set({ priceLogs, ...metrics });
  },

  clearCachedIbgeData: async () => {
    await Promise.all([clearIbgeCache(), clearSyncMetadata()]);
    const state = get();
    const localIbgeMap = new Map<string, number | null>();
    const nationalIbgeMap = new Map<string, number | null>();
    const metrics = recomputeMetrics({
      profile: state.profile,
      basketItems: state.basketItems,
      priceLogs: state.priceLogs,
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods: [],
      selectedPeriod: null,
    });

    set({
      localIbgeMap,
      nationalIbgeMap,
      availablePeriods: [],
      lastSyncedAt: null,
      offlineWarning: null,
      ...metrics,
    });
  },
}));
