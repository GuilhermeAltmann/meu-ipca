import {
  IBGE_AGGREGATES_BASE_URL,
  IBGE_LOCALITIES_BASE_URL,
  IbgeApiError,
  fetchAvailableIpcaPeriods,
  fetchIpcaMonthlyVariations,
  fetchIpcaOfficialSummary,
  fetchMunicipalitiesByUf,
} from '@/services/ibgeApi';
import type { IbgeAggregateVariableResponse } from '@/types/ibge';

describe('ibgeApi HTTP client (T14 — offline mocked fetch)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function mockFetchJson(payload: unknown, ok = true, status = 200): jest.Mock {
    const fetchMock = jest.fn(async () => ({
      ok,
      status,
      json: async () => payload,
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('fetches and sorts available YYYYMM periods from Agregados v3', async () => {
    const fetchMock = mockFetchJson([
      { id: '202611', literals: ['novembro 2026'] },
      { id: '202610', literals: ['outubro 2026'] },
      { id: 'invalid', literals: ['bad'] },
    ]);

    const periods = await fetchAvailableIpcaPeriods();

    expect(fetchMock).toHaveBeenCalledWith(
      `${IBGE_AGGREGATES_BASE_URL}/periodos`,
      expect.objectContaining({ method: 'GET' }),
    );
    expect(periods).toEqual(['202610', '202611']);
  });

  it('builds monthly variations URL with 7169 included and parses IBGE special values', async () => {
    const fixture: IbgeAggregateVariableResponse[] = [
      {
        id: '63',
        variavel: 'IPCA - Variação mensal',
        unidade: '%',
        resultados: [
          {
            classificacoes: [
              {
                id: '315',
                nome: 'Geral, grupo, subgrupo, item e subitem',
                categoria: { '7169': 'Índice geral' },
              },
            ],
            series: [
              {
                localidade: {
                  id: '3501',
                  nivel: { id: 'N7', nome: 'Região Metropolitana' },
                  nome: 'São Paulo - SP',
                },
                serie: {
                  '202610': '0.14',
                  '202611': '-',
                },
              },
            ],
          },
          {
            classificacoes: [
              {
                id: '315',
                nome: 'Geral, grupo, subgrupo, item e subitem',
                categoria: { '7635': '5101011.Metrô' },
              },
            ],
            series: [
              {
                localidade: {
                  id: '3501',
                  nivel: { id: 'N7', nome: 'Região Metropolitana' },
                  nome: 'São Paulo - SP',
                },
                serie: {
                  '202608': '..',
                  '202609': '...',
                  '202610': 'X',
                  '202611': '-0.32',
                },
              },
            ],
          },
        ],
      },
    ];

    const fetchMock = mockFetchJson(fixture);

    const observations = await fetchIpcaMonthlyVariations({
      localityParam: 'N7[3501]',
      c315Codes: ['7635', '7635'],
      periodsParam: '-12',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${IBGE_AGGREGATES_BASE_URL}/periodos/-12/variaveis/63?localidades=N7[3501]&classificacao=315[7169,7635]`,
      expect.objectContaining({ method: 'GET' }),
    );

    const byKey = new Map(
      observations.map((o) => [`${o.c315Code}_${o.period}`, o.value]),
    );
    expect(byKey.get('7169_202610')).toBe(0.14);
    expect(byKey.get('7169_202611')).toBe(0); // '-' -> 0
    expect(byKey.get('7635_202608')).toBeNull(); // '..' -> null
    expect(byKey.get('7635_202609')).toBeNull(); // '...' -> null
    expect(byKey.get('7635_202610')).toBeNull(); // 'X' -> null
    expect(byKey.get('7635_202611')).toBe(-0.32);
  });

  it('builds official summary URL with N1[all] combined with local area without duplicating N1[all]', async () => {
    const fetchMock = mockFetchJson([]);

    await fetchIpcaOfficialSummary({
      localityParam: 'N7[3501]',
      periodsParam: '-12',
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${IBGE_AGGREGATES_BASE_URL}/periodos/-12/variaveis/63|69|2265?localidades=N1[all]|N7[3501]&classificacao=315[7169]`,
      expect.any(Object),
    );

    await fetchIpcaOfficialSummary({
      localityParam: 'N1[all]',
      periodsParam: '-12',
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${IBGE_AGGREGATES_BASE_URL}/periodos/-12/variaveis/63|69|2265?localidades=N1[all]&classificacao=315[7169]`,
      expect.any(Object),
    );
  });

  it('fetches municipalities by UF from Localidades v1', async () => {
    const fetchMock = mockFetchJson([
      { id: 3509502, nome: 'Campinas' },
      { id: 3550308, nome: 'São Paulo' },
    ]);

    const cities = await fetchMunicipalitiesByUf('sp');

    expect(fetchMock).toHaveBeenCalledWith(
      `${IBGE_LOCALITIES_BASE_URL}/estados/SP/municipios?orderBy=nome`,
      expect.any(Object),
    );
    expect(cities).toEqual([
      { ibgeCode: '3509502', name: 'Campinas' },
      { ibgeCode: '3550308', name: 'São Paulo' },
    ]);
  });

  it('throws IbgeApiError on HTTP 500 and on request timeout/abort', async () => {
    mockFetchJson({}, false, 500);
    await expect(fetchAvailableIpcaPeriods()).rejects.toThrow(IbgeApiError);

    globalThis.fetch = jest.fn(async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    }) as unknown as typeof fetch;

    await expect(fetchAvailableIpcaPeriods(50)).rejects.toMatchObject({
      name: 'IbgeApiError',
      isTimeout: true,
    });
  });
});
