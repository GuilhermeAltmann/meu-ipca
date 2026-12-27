import { IPCA_GENERAL_CODE } from '@/data/ipcaGroups';
import {
  buildIbgeVariationKey,
  calculateAccumulatedRate,
  calculateMonthlyPersonalIpca,
  calculatePersonalSeries,
  getItemRawWeight,
} from '@/domain/calculator';
import type { BasketItem, UserPriceLog } from '@/types/domain';

function makeBasketItem(overrides: Partial<BasketItem> & Pick<BasketItem, 'id' | 'displayName' | 'groupId'>): BasketItem {
  const now = '2026-11-01T00:00:00.000Z';
  return {
    catalogItemId: overrides.id,
    ibgeCode: '7173',
    unitLabel: 'Unidade',
    isCustom: false,
    isActive: true,
    monthlySpendBrl: 100,
    importanceLevel: 2,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makePriceLog(
  basketItemId: string,
  period: string,
  priceBrl: number,
): UserPriceLog {
  const now = '2026-11-01T00:00:00.000Z';
  return {
    id: `${basketItemId}_${period}`,
    basketItemId,
    period,
    priceBrl,
    note: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe('calculator — monthly personal IPCA (T07)', () => {
  it('Golden Case G1: weighted average by currency (R$)', () => {
    const aluguel = makeBasketItem({
      id: 'aluguel',
      displayName: 'Aluguel residencial',
      groupId: 2,
      ibgeCode: '7448',
      monthlySpendBrl: 2000,
    });
    const gasolina = makeBasketItem({
      id: 'gasolina',
      displayName: 'Gasolina',
      groupId: 5,
      ibgeCode: '7657',
      monthlySpendBrl: 500,
    });

    const ibge = new Map<string, number | null>([
      [buildIbgeVariationKey('7448', '202611'), 0.5],
      [buildIbgeVariationKey('7657', '202611'), 4.0],
    ]);

    const result = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [aluguel, gasolina],
      weightMode: 'currency',
      priceLogs: [],
      ibgeLocalVariationsByKey: ibge,
      officialLocalRate: 0.22,
      officialNationalRate: 0.36,
    });

    expect(result.personalRate).toBeCloseTo(1.2, 4);
    expect(result.coverageRatio).toBeCloseTo(1.0, 4);
    expect(result.deltaVsLocalPp).toBeCloseTo(0.98, 4);
    expect(result.deltaVsNationalPp).toBeCloseTo(0.84, 4);

    const aluguelRes = result.itemResults.find((i) => i.basketItemId === 'aluguel');
    const gasolinaRes = result.itemResults.find((i) => i.basketItemId === 'gasolina');
    expect(aluguelRes?.normalizedWeight).toBeCloseTo(0.8, 4);
    expect(aluguelRes?.contributionPp).toBeCloseTo(0.4, 4);
    expect(gasolinaRes?.normalizedWeight).toBeCloseTo(0.2, 4);
    expect(gasolinaRes?.contributionPp).toBeCloseTo(0.8, 4);

    expect(result.topVillains[0]?.basketItemId).toBe('gasolina');
    expect(result.topReliefs).toHaveLength(0);
    expect(result.groupResults).toHaveLength(2);
  });

  it('Golden Case G2: level weight mode (1 / 2 / 4)', () => {
    const itemA = makeBasketItem({
      id: 'a',
      displayName: 'Item A',
      groupId: 1,
      ibgeCode: '1001',
      importanceLevel: 3,
    });
    const itemB = makeBasketItem({
      id: 'b',
      displayName: 'Item B',
      groupId: 1,
      ibgeCode: '1002',
      importanceLevel: 2,
    });
    const itemC = makeBasketItem({
      id: 'c',
      displayName: 'Item C',
      groupId: 2,
      ibgeCode: '1003',
      importanceLevel: 1,
    });

    expect(getItemRawWeight(itemA, 'level')).toBe(4);
    expect(getItemRawWeight(itemB, 'level')).toBe(2);
    expect(getItemRawWeight(itemC, 'level')).toBe(1);

    const ibge = new Map<string, number | null>([
      [buildIbgeVariationKey('1001', '202611'), 1.0],
      [buildIbgeVariationKey('1002', '202611'), -0.5],
      [buildIbgeVariationKey('1003', '202611'), 4.0],
    ]);

    const result = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [itemA, itemB, itemC],
      weightMode: 'level',
      priceLogs: [],
      ibgeLocalVariationsByKey: ibge,
    });

    expect(result.personalRate).toBeCloseTo(1.0, 4);
    expect(result.topReliefs).toHaveLength(1);
    expect(result.topReliefs[0]?.basketItemId).toBe('b');

    const group1 = result.groupResults.find((g) => g.groupId === 1);
    expect(group1?.weightShare).toBeCloseTo(6 / 7, 4);
    expect(group1?.contributionPp).toBeCloseTo(3 / 7, 4);
    expect(group1?.averageVariation).toBeCloseTo(0.5, 4);
  });

  it('Golden Case G3: hybrid user price override takes precedence over IBGE', () => {
    const cafe = makeBasketItem({
      id: 'cafe_moido',
      displayName: 'Café moído',
      groupId: 1,
      ibgeCode: '7392',
      monthlySpendBrl: 100,
    });
    const arroz = makeBasketItem({
      id: 'arroz',
      displayName: 'Arroz',
      groupId: 1,
      ibgeCode: '7173',
      monthlySpendBrl: 100,
    });

    const ibge = new Map<string, number | null>([
      [buildIbgeVariationKey('7392', '202611'), 1.0],
      [buildIbgeVariationKey('7173', '202611'), -1.0],
    ]);

    const logs = [
      makePriceLog('cafe_moido', '202610', 20),
      makePriceLog('cafe_moido', '202611', 25),
    ];

    const result = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [cafe, arroz],
      weightMode: 'currency',
      priceLogs: logs,
      ibgeLocalVariationsByKey: ibge,
    });

    const cafeRes = result.itemResults.find((i) => i.basketItemId === 'cafe_moido');
    const arrozRes = result.itemResults.find((i) => i.basketItemId === 'arroz');

    expect(cafeRes?.source).toBe('user_price');
    expect(cafeRes?.variation).toBeCloseTo(25.0, 4);
    expect(arrozRes?.source).toBe('ibge');
    expect(arrozRes?.variation).toBeCloseTo(-1.0, 4);
    expect(result.personalRate).toBeCloseTo(12.0, 4);
  });

  it('Golden Case G4: renormalizes weights when an item has null IBGE data', () => {
    const aluguel = makeBasketItem({
      id: 'aluguel',
      displayName: 'Aluguel',
      groupId: 2,
      ibgeCode: '7448',
      monthlySpendBrl: 1000,
    });
    const metro = makeBasketItem({
      id: 'metro',
      displayName: 'Metrô',
      groupId: 5,
      ibgeCode: '7635',
      monthlySpendBrl: 500,
    });
    const energia = makeBasketItem({
      id: 'energia_eletrica',
      displayName: 'Energia',
      groupId: 2,
      ibgeCode: '7485',
      monthlySpendBrl: 1000,
    });

    const ibge = new Map<string, number | null>([
      [buildIbgeVariationKey('7448', '202611'), 1.0],
      [buildIbgeVariationKey('7635', '202611'), null],
      [buildIbgeVariationKey('7485', '202611'), 3.0],
    ]);

    const result = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [aluguel, metro, energia],
      weightMode: 'currency',
      priceLogs: [],
      ibgeLocalVariationsByKey: ibge,
    });

    expect(result.coverageRatio).toBeCloseTo(0.8, 4);
    expect(result.missingItemsCount).toBe(1);
    expect(result.coveredItemsCount).toBe(2);
    expect(result.personalRate).toBeCloseTo(2.0, 4);

    const metroRes = result.itemResults.find((i) => i.basketItemId === 'metro');
    expect(metroRes?.source).toBe('unavailable');
    expect(metroRes?.variation).toBeNull();
    expect(metroRes?.contributionPp).toBeNull();
  });

  it('handles edge cases cleanly without NaN or Infinity', () => {
    // 1. Empty basket
    const empty = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [],
      weightMode: 'currency',
      priceLogs: [],
      ibgeLocalVariationsByKey: new Map(),
    });
    expect(empty.personalRate).toBeNull();
    expect(empty.coverageRatio).toBe(0);
    expect(empty.itemResults).toEqual([]);
    expect(empty.groupResults).toEqual([]);

    // 2. All items with monthlySpendBrl = 0
    const zeroSpendItem = makeBasketItem({
      id: 'arroz',
      displayName: 'Arroz',
      groupId: 1,
      ibgeCode: '7173',
      monthlySpendBrl: 0,
    });
    const zeroSpend = calculateMonthlyPersonalIpca({
      period: '202611',
      basketItems: [zeroSpendItem],
      weightMode: 'currency',
      priceLogs: [],
      ibgeLocalVariationsByKey: new Map([[buildIbgeVariationKey('7173', '202611'), 1.5]]),
    });
    expect(zeroSpend.personalRate).toBeNull();
    expect(zeroSpend.coverageRatio).toBe(0);

    // 3. Single user price log (no previous month) falls back to IBGE for catalog items, unavailable for custom
    const catalogItem = makeBasketItem({
      id: 'cafe_moido',
      displayName: 'Café',
      groupId: 1,
      ibgeCode: '7392',
      monthlySpendBrl: 100,
    });
    const customItem = makeBasketItem({
      id: 'custom_whey',
      catalogItemId: null,
      ibgeCode: null,
      isCustom: true,
      displayName: 'Whey Protein',
      groupId: 1,
      monthlySpendBrl: 100,
    });
    const singleMonth = calculateMonthlyPersonalIpca({
      period: '202601', // Also tests year boundary previousPeriod('202601') -> '202512'
      basketItems: [catalogItem, customItem],
      weightMode: 'currency',
      priceLogs: [
        makePriceLog('cafe_moido', '202601', 25),
        makePriceLog('custom_whey', '202601', 120),
      ],
      ibgeLocalVariationsByKey: new Map([
        [buildIbgeVariationKey('7392', '202601'), -2.5],
      ]),
    });

    expect(singleMonth.personalRate).toBeCloseTo(-2.5, 4);
    expect(singleMonth.coverageRatio).toBeCloseTo(0.5, 4);
    expect(
      singleMonth.itemResults.find((i) => i.basketItemId === 'cafe_moido')?.source,
    ).toBe('ibge');
    expect(
      singleMonth.itemResults.find((i) => i.basketItemId === 'custom_whey')?.source,
    ).toBe('unavailable');
  });
});

describe('calculator — compound accumulation & series (T08)', () => {
  it('Golden Case G5: geometric compound accumulation across 3 months with deflation', () => {
    const result = calculateAccumulatedRate([1.0, -0.5, 2.0]);
    expect(result.rate).toBeCloseTo(2.5049, 4);
    expect(result.monthsIncluded).toBe(3);
    expect(result.expectedMonths).toBe(3);
    expect(result.isPartial).toBe(false);
  });

  it('handles null gaps and empty lists cleanly', () => {
    const partial = calculateAccumulatedRate([1.0, null, 2.0]);
    expect(partial.rate).toBeCloseTo(3.02, 4);
    expect(partial.monthsIncluded).toBe(2);
    expect(partial.expectedMonths).toBe(3);
    expect(partial.isPartial).toBe(true);

    const allNull = calculateAccumulatedRate([null, null]);
    expect(allNull.rate).toBeNull();
    expect(allNull.monthsIncluded).toBe(0);
    expect(allNull.expectedMonths).toBe(2);
    expect(allNull.isPartial).toBe(true);

    const empty = calculateAccumulatedRate([]);
    expect(empty.rate).toBeNull();
    expect(empty.monthsIncluded).toBe(0);
    expect(empty.expectedMonths).toBe(0);
    expect(empty.isPartial).toBe(false);
  });

  it('computes monthly series, YTD, and 12M aggregates for personal vs official', () => {
    const arroz = makeBasketItem({
      id: 'arroz',
      displayName: 'Arroz',
      groupId: 1,
      ibgeCode: '7173',
      monthlySpendBrl: 100,
    });

    const periods = ['202512', '202601', '202602', '202603'];
    const localIbge = new Map<string, number | null>([
      [buildIbgeVariationKey('7173', '202512'), 1.0],
      [buildIbgeVariationKey('7173', '202601'), 1.0],
      [buildIbgeVariationKey('7173', '202602'), -0.5],
      [buildIbgeVariationKey('7173', '202603'), 2.0],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202512'), 0.5],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202601'), 0.5],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202602'), 0.5],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202603'), 0.5],
    ]);
    const nationalIbge = new Map<string, number | null>([
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202512'), 0.4],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202601'), 0.4],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202602'), 0.4],
      [buildIbgeVariationKey(IPCA_GENERAL_CODE, '202603'), 0.4],
    ]);

    const series = calculatePersonalSeries({
      periods,
      basketItems: [arroz],
      weightMode: 'currency',
      priceLogs: [],
      ibgeLocalVariationsByKey: localIbge,
      ibgeNationalVariationsByKey: nationalIbge,
    });

    expect(series.monthlyResults).toHaveLength(4);
    // YTD covers 202601, 202602, 202603 -> matches Golden Case G5 (2.5049%)
    expect(series.ytd.personal.rate).toBeCloseTo(2.5049, 4);
    expect(series.ytd.personal.monthsIncluded).toBe(3);
    expect(series.ytd.personal.isPartial).toBe(false);

    // Official local YTD: (1.005^3 - 1) * 100 = 1.5075125
    expect(series.ytd.officialLocal.rate).toBeCloseTo(1.5075, 4);
    // Official national YTD: (1.004^3 - 1) * 100 = 1.2048064
    expect(series.ytd.officialNational.rate).toBeCloseTo(1.2048, 4);

    // last12Months over 4 periods: (1.01 * 1.01 * 0.995 * 1.02 - 1) * 100 = 3.529949
    expect(series.last12Months.personal.rate).toBeCloseTo(3.5299, 4);
    expect(series.last12Months.personal.monthsIncluded).toBe(4);
  });
});
