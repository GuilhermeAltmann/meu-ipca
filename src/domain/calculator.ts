import { IPCA_GENERAL_CODE } from '@/data/ipcaGroups';
import type {
  AccumulatedResult,
  BasketItem,
  GroupCalculationResult,
  ImportanceLevel,
  IpcaGroupId,
  ItemCalculationResult,
  MonthlyCalculationResult,
  UserPriceLog,
  VariationSource,
  WeightMode,
} from '@/types/domain';
import { getYtdPeriods, previousPeriod } from '@/utils/periods';

const LEVEL_WEIGHTS: Readonly<Record<ImportanceLevel, number>> = {
  1: 1,
  2: 2,
  3: 4,
};

export interface ResolvedItemVariation {
  variation: number | null;
  source: VariationSource;
  currentPriceBrl?: number;
  previousPriceBrl?: number;
}

export interface ResolveItemVariationParams {
  item: BasketItem;
  period: string;
  /** Map keyed by `${basketItemId}_${period}` -> UserPriceLog */
  priceLogsByKey: ReadonlyMap<string, UserPriceLog>;
  /** Map keyed by `${c315Code}_${period}` -> monthly variation (variable 63) or null */
  ibgeLocalVariationsByKey: ReadonlyMap<string, number | null>;
}

export interface CalculateMonthlyPersonalIpcaParams {
  period: string;
  basketItems: readonly BasketItem[];
  weightMode: WeightMode;
  priceLogs: readonly UserPriceLog[];
  /** Map keyed by `${c315Code}_${period}` -> monthly variation (variable 63) or null */
  ibgeLocalVariationsByKey: ReadonlyMap<string, number | null>;
  officialLocalRate?: number | null;
  officialNationalRate?: number | null;
}

export function buildPriceLogKey(basketItemId: string, period: string): string {
  return `${basketItemId}_${period}`;
}

export function buildIbgeVariationKey(c315Code: string, period: string): string {
  return `${c315Code}_${period}`;
}

export function indexPriceLogs(
  priceLogs: readonly UserPriceLog[],
): Map<string, UserPriceLog> {
  const map = new Map<string, UserPriceLog>();
  for (const log of priceLogs) {
    map.set(buildPriceLogKey(log.basketItemId, log.period), log);
  }
  return map;
}

export function getItemRawWeight(
  item: BasketItem,
  weightMode: WeightMode,
): number {
  if (!item.isActive) {
    return 0;
  }

  if (weightMode === 'currency') {
    if (!Number.isFinite(item.monthlySpendBrl) || item.monthlySpendBrl <= 0) {
      return 0;
    }
    return item.monthlySpendBrl;
  }

  return LEVEL_WEIGHTS[item.importanceLevel] ?? 0;
}

export function resolveItemMonthlyVariation(
  params: ResolveItemVariationParams,
): ResolvedItemVariation {
  const { item, period, priceLogsByKey, ibgeLocalVariationsByKey } = params;
  const prevPeriod = previousPeriod(period);

  const currLog = priceLogsByKey.get(buildPriceLogKey(item.id, period));
  const prevLog = priceLogsByKey.get(buildPriceLogKey(item.id, prevPeriod));

  if (
    currLog &&
    prevLog &&
    Number.isFinite(currLog.priceBrl) &&
    Number.isFinite(prevLog.priceBrl) &&
    currLog.priceBrl > 0 &&
    prevLog.priceBrl > 0
  ) {
    const variation =
      ((currLog.priceBrl - prevLog.priceBrl) / prevLog.priceBrl) * 100;
    return {
      variation,
      source: 'user_price',
      currentPriceBrl: currLog.priceBrl,
      previousPriceBrl: prevLog.priceBrl,
    };
  }

  if (!item.isCustom && item.ibgeCode !== null) {
    const ibgeVal = ibgeLocalVariationsByKey.get(
      buildIbgeVariationKey(item.ibgeCode, period),
    );
    if (ibgeVal !== undefined && ibgeVal !== null && Number.isFinite(ibgeVal)) {
      return {
        variation: ibgeVal,
        source: 'ibge',
        currentPriceBrl: currLog?.priceBrl,
        previousPriceBrl: prevLog?.priceBrl,
      };
    }
  }

  return {
    variation: null,
    source: 'unavailable',
    currentPriceBrl: currLog?.priceBrl,
    previousPriceBrl: prevLog?.priceBrl,
  };
}

export function calculateMonthlyPersonalIpca(
  params: CalculateMonthlyPersonalIpcaParams,
): MonthlyCalculationResult {
  const {
    period,
    basketItems,
    weightMode,
    priceLogs,
    ibgeLocalVariationsByKey,
    officialLocalRate = null,
    officialNationalRate = null,
  } = params;

  const activeItems = basketItems.filter((item) => item.isActive);
  const priceLogsByKey = indexPriceLogs(priceLogs);

  const resolvedEntries = activeItems.map((item) => {
    const rawWeight = getItemRawWeight(item, weightMode);
    const resolved = resolveItemMonthlyVariation({
      item,
      period,
      priceLogsByKey,
      ibgeLocalVariationsByKey,
    });
    return { item, rawWeight, resolved };
  });

  const totalActiveWeight = resolvedEntries.reduce(
    (sum, entry) => sum + entry.rawWeight,
    0,
  );

  const coveredEntries = resolvedEntries.filter(
    (entry) => entry.rawWeight > 0 && entry.resolved.variation !== null,
  );

  const totalCoveredWeight = coveredEntries.reduce(
    (sum, entry) => sum + entry.rawWeight,
    0,
  );

  const coveredItemsCount = coveredEntries.length;
  const activeItemsCount = activeItems.length;
  const missingItemsCount = activeItemsCount - coveredItemsCount;
  const coverageRatio =
    totalActiveWeight > 0 ? totalCoveredWeight / totalActiveWeight : 0;

  if (totalCoveredWeight <= 0) {
    const itemResults: ItemCalculationResult[] = resolvedEntries.map(
      ({ item, rawWeight, resolved }) => ({
        basketItemId: item.id,
        displayName: item.displayName,
        groupId: item.groupId,
        ibgeCode: item.ibgeCode,
        isCustom: item.isCustom,
        rawWeight,
        normalizedWeight: 0,
        variation: resolved.variation,
        contributionPp: null,
        source: resolved.source,
        currentPriceBrl: resolved.currentPriceBrl,
        previousPriceBrl: resolved.previousPriceBrl,
      }),
    );

    return {
      period,
      personalRate: null,
      officialLocalRate,
      officialNationalRate,
      deltaVsLocalPp: null,
      deltaVsNationalPp: null,
      coverageRatio: 0,
      activeItemsCount,
      coveredItemsCount: 0,
      missingItemsCount,
      itemResults,
      topVillains: [],
      topReliefs: [],
      groupResults: [],
    };
  }

  let personalRate = 0;

  const groupAgg = new Map<
    IpcaGroupId,
    { weightShare: number; contributionPp: number; itemsCount: number }
  >();

  const itemResults: ItemCalculationResult[] = resolvedEntries.map(
    ({ item, rawWeight, resolved }) => {
      const isCovered = rawWeight > 0 && resolved.variation !== null;
      const normalizedWeight = isCovered ? rawWeight / totalCoveredWeight : 0;
      const contributionPp =
        isCovered && resolved.variation !== null
          ? normalizedWeight * resolved.variation
          : null;

      if (contributionPp !== null) {
        personalRate += contributionPp;

        const existing = groupAgg.get(item.groupId);
        if (existing) {
          existing.weightShare += normalizedWeight;
          existing.contributionPp += contributionPp;
          existing.itemsCount += 1;
        } else {
          groupAgg.set(item.groupId, {
            weightShare: normalizedWeight,
            contributionPp,
            itemsCount: 1,
          });
        }
      }

      return {
        basketItemId: item.id,
        displayName: item.displayName,
        groupId: item.groupId,
        ibgeCode: item.ibgeCode,
        isCustom: item.isCustom,
        rawWeight,
        normalizedWeight,
        variation: resolved.variation,
        contributionPp,
        source: resolved.source,
        currentPriceBrl: resolved.currentPriceBrl,
        previousPriceBrl: resolved.previousPriceBrl,
      };
    },
  );

  const topVillains = itemResults
    .filter(
      (item): item is ItemCalculationResult & { contributionPp: number } =>
        item.contributionPp !== null && item.contributionPp > 0,
    )
    .sort((a, b) => b.contributionPp - a.contributionPp)
    .slice(0, 5);

  const topReliefs = itemResults
    .filter(
      (item): item is ItemCalculationResult & { contributionPp: number } =>
        item.contributionPp !== null && item.contributionPp < 0,
    )
    .sort((a, b) => a.contributionPp - b.contributionPp)
    .slice(0, 5);

  const groupResults: GroupCalculationResult[] = Array.from(groupAgg.entries())
    .map(([groupId, agg]) => ({
      groupId,
      weightShare: agg.weightShare,
      contributionPp: agg.contributionPp,
      averageVariation:
        agg.weightShare > 0 ? agg.contributionPp / agg.weightShare : 0,
      itemsCount: agg.itemsCount,
    }))
    .sort((a, b) => Math.abs(b.contributionPp) - Math.abs(a.contributionPp));

  const deltaVsLocalPp =
    officialLocalRate !== null && Number.isFinite(officialLocalRate)
      ? personalRate - officialLocalRate
      : null;

  const deltaVsNationalPp =
    officialNationalRate !== null && Number.isFinite(officialNationalRate)
      ? personalRate - officialNationalRate
      : null;

  return {
    period,
    personalRate,
    officialLocalRate,
    officialNationalRate,
    deltaVsLocalPp,
    deltaVsNationalPp,
    coverageRatio,
    activeItemsCount,
    coveredItemsCount,
    missingItemsCount,
    itemResults,
    topVillains,
    topReliefs,
    groupResults,
  };
}

export function calculateAccumulatedRate(
  monthlyRates: readonly (number | null | undefined)[],
): AccumulatedResult {
  const expectedMonths = monthlyRates.length;
  let product = 1;
  let monthsIncluded = 0;

  for (const rate of monthlyRates) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) {
      continue;
    }
    product *= 1 + rate / 100;
    monthsIncluded += 1;
  }

  if (monthsIncluded === 0) {
    return {
      rate: null,
      monthsIncluded: 0,
      expectedMonths,
      isPartial: expectedMonths > 0,
    };
  }

  return {
    rate: (product - 1) * 100,
    monthsIncluded,
    expectedMonths,
    isPartial: monthsIncluded < expectedMonths,
  };
}

export interface CalculatePersonalSeriesParams {
  periods: readonly string[];
  basketItems: readonly BasketItem[];
  weightMode: WeightMode;
  priceLogs: readonly UserPriceLog[];
  /** Map keyed by `${c315Code}_${period}` -> monthly variation (variable 63) or null */
  ibgeLocalVariationsByKey: ReadonlyMap<string, number | null>;
  /** Optional map keyed by `${c315Code}_${period}` for national (N1) general index */
  ibgeNationalVariationsByKey?: ReadonlyMap<string, number | null>;
}

export interface PersonalSeriesAggregation {
  monthlyResults: MonthlyCalculationResult[];
  ytd: {
    personal: AccumulatedResult;
    officialLocal: AccumulatedResult;
    officialNational: AccumulatedResult;
  };
  last12Months: {
    personal: AccumulatedResult;
    officialLocal: AccumulatedResult;
    officialNational: AccumulatedResult;
  };
}

export function calculatePersonalSeries(
  params: CalculatePersonalSeriesParams,
): PersonalSeriesAggregation {
  const {
    periods,
    basketItems,
    weightMode,
    priceLogs,
    ibgeLocalVariationsByKey,
    ibgeNationalVariationsByKey,
  } = params;

  const monthlyResults = periods.map((period) => {
    const officialLocalRate =
      ibgeLocalVariationsByKey.get(
        buildIbgeVariationKey(IPCA_GENERAL_CODE, period),
      ) ?? null;

    const officialNationalRate =
      ibgeNationalVariationsByKey?.get(
        buildIbgeVariationKey(IPCA_GENERAL_CODE, period),
      ) ?? null;

    return calculateMonthlyPersonalIpca({
      period,
      basketItems,
      weightMode,
      priceLogs,
      ibgeLocalVariationsByKey,
      officialLocalRate,
      officialNationalRate,
    });
  });

  const byPeriod = new Map(monthlyResults.map((res) => [res.period, res]));
  const endPeriod = periods[periods.length - 1];

  const ytdPeriods = endPeriod ? getYtdPeriods(endPeriod) : [];
  const ytdPersonal = calculateAccumulatedRate(
    ytdPeriods.map((p) => byPeriod.get(p)?.personalRate ?? null),
  );
  const ytdOfficialLocal = calculateAccumulatedRate(
    ytdPeriods.map((p) => byPeriod.get(p)?.officialLocalRate ?? null),
  );
  const ytdOfficialNational = calculateAccumulatedRate(
    ytdPeriods.map((p) => byPeriod.get(p)?.officialNationalRate ?? null),
  );

  const last12Slice = monthlyResults.slice(-12);
  const last12Personal = calculateAccumulatedRate(
    last12Slice.map((r) => r.personalRate),
  );
  const last12OfficialLocal = calculateAccumulatedRate(
    last12Slice.map((r) => r.officialLocalRate),
  );
  const last12OfficialNational = calculateAccumulatedRate(
    last12Slice.map((r) => r.officialNationalRate),
  );

  return {
    monthlyResults,
    ytd: {
      personal: ytdPersonal,
      officialLocal: ytdOfficialLocal,
      officialNational: ytdOfficialNational,
    },
    last12Months: {
      personal: last12Personal,
      officialLocal: last12OfficialLocal,
      officialNational: last12OfficialNational,
    },
  };
}
