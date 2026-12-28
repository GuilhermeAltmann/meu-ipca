import { IPCA_GENERAL_CODE } from '@/data/ipcaGroups';
import type {
  IbgeLocalityLevel,
  IbgeObservation,
  IbgeVariableId,
} from '@/types/domain';
import type {
  IbgeAggregateVariableResponse,
  IbgeMunicipalityResponse,
  IbgePeriodResponse,
} from '@/types/ibge';
import { parseIbgeNumericValue } from '@/utils/ibgeParser';
import { isValidPeriod } from '@/utils/periods';

export const IBGE_AGGREGATES_BASE_URL =
  'https://servicodados.ibge.gov.br/api/v3/agregados/7060';

export const IBGE_LOCALITIES_BASE_URL =
  'https://servicodados.ibge.gov.br/api/v1/localidades';

export const DEFAULT_IBGE_TIMEOUT_MS = 15000;

const VALID_VARIABLE_IDS = new Set<IbgeVariableId>(['63', '69', '2265', '66']);
const VALID_LOCALITY_LEVELS = new Set<IbgeLocalityLevel>(['N1', 'N6', 'N7']);

export class IbgeApiError extends Error {
  public readonly status?: number;
  public readonly isTimeout: boolean;

  constructor(
    message: string,
    options?: { status?: number; isTimeout?: boolean },
  ) {
    super(message);
    this.name = 'IbgeApiError';
    this.status = options?.status;
    this.isTimeout = options?.isTimeout ?? false;
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = DEFAULT_IBGE_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new IbgeApiError(
        `Erro HTTP ${response.status} ao consultar API do IBGE.`,
        { status: response.status },
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof IbgeApiError) {
      throw error;
    }

    const isAbortError =
      error instanceof Error &&
      (error.name === 'AbortError' ||
        error.message.toLowerCase().includes('abort'));

    if (isAbortError) {
      throw new IbgeApiError(
        'Tempo limite esgotado ao consultar os servidores do IBGE.',
        { isTimeout: true },
      );
    }

    throw new IbgeApiError(
      error instanceof Error
        ? `Falha de rede ao consultar o IBGE: ${error.message}`
        : 'Falha de rede desconhecida ao consultar o IBGE.',
    );
  } finally {
    clearTimeout(timer);
  }
}

function flattenAggregateResponses(
  responses: readonly IbgeAggregateVariableResponse[],
  fetchedAt: string,
): IbgeObservation[] {
  const observations: IbgeObservation[] = [];

  for (const variableBlock of responses) {
    const variableId = variableBlock.id as IbgeVariableId;
    if (!VALID_VARIABLE_IDS.has(variableId)) {
      continue;
    }

    for (const resultItem of variableBlock.resultados ?? []) {
      const c315Classification = (resultItem.classificacoes ?? []).find(
        (c) => c.id === '315',
      );
      const categoryKeys = c315Classification
        ? Object.keys(c315Classification.categoria ?? {})
        : [];
      const c315Code = categoryKeys[0];

      if (!c315Code) {
        continue;
      }

      for (const seriesItem of resultItem.series ?? []) {
        const localityLevel = seriesItem.localidade?.nivel
          ?.id as IbgeLocalityLevel;
        const localityCode = seriesItem.localidade?.id;

        if (
          !localityCode ||
          !VALID_LOCALITY_LEVELS.has(localityLevel)
        ) {
          continue;
        }

        for (const [period, rawValue] of Object.entries(
          seriesItem.serie ?? {},
        )) {
          if (!isValidPeriod(period)) {
            continue;
          }

          observations.push({
            localityLevel,
            localityCode: String(localityCode),
            c315Code,
            variableId,
            period,
            value: parseIbgeNumericValue(rawValue),
            fetchedAt,
          });
        }
      }
    }
  }

  return observations;
}

export async function fetchAvailableIpcaPeriods(
  timeoutMs = DEFAULT_IBGE_TIMEOUT_MS,
): Promise<string[]> {
  const url = `${IBGE_AGGREGATES_BASE_URL}/periodos`;
  const data = await fetchJsonWithTimeout<IbgePeriodResponse[]>(url, timeoutMs);

  return data
    .map((item) => item.id)
    .filter((id): id is string => typeof id === 'string' && isValidPeriod(id))
    .sort();
}

export interface FetchIpcaMonthlyVariationsParams {
  localityParam: string;
  c315Codes: readonly string[];
  periodsParam?: string;
  timeoutMs?: number;
}

export async function fetchIpcaMonthlyVariations(
  params: FetchIpcaMonthlyVariationsParams,
): Promise<IbgeObservation[]> {
  const {
    localityParam,
    c315Codes,
    periodsParam = '-13',
    timeoutMs = DEFAULT_IBGE_TIMEOUT_MS,
  } = params;

  const uniqueCodes = Array.from(
    new Set([
      IPCA_GENERAL_CODE,
      ...c315Codes.map((code) => code.trim()).filter((code) => code.length > 0),
    ]),
  );

  const url = `${IBGE_AGGREGATES_BASE_URL}/periodos/${periodsParam}/variaveis/63?localidades=${localityParam}&classificacao=315[${uniqueCodes.join(',')}]`;
  const data = await fetchJsonWithTimeout<IbgeAggregateVariableResponse[]>(
    url,
    timeoutMs,
  );

  return flattenAggregateResponses(data, new Date().toISOString());
}

export interface FetchIpcaOfficialSummaryParams {
  localityParam: string;
  periodsParam?: string;
  timeoutMs?: number;
}

export async function fetchIpcaOfficialSummary(
  params: FetchIpcaOfficialSummaryParams,
): Promise<IbgeObservation[]> {
  const {
    localityParam,
    periodsParam = '-13',
    timeoutMs = DEFAULT_IBGE_TIMEOUT_MS,
  } = params;

  const localities =
    localityParam === 'N1[all]' ? 'N1[all]' : `N1[all]|${localityParam}`;

  const url = `${IBGE_AGGREGATES_BASE_URL}/periodos/${periodsParam}/variaveis/63|69|2265?localidades=${localities}&classificacao=315[${IPCA_GENERAL_CODE}]`;
  const data = await fetchJsonWithTimeout<IbgeAggregateVariableResponse[]>(
    url,
    timeoutMs,
  );

  return flattenAggregateResponses(data, new Date().toISOString());
}

export async function fetchMunicipalitiesByUf(
  ufSigla: string,
  timeoutMs = DEFAULT_IBGE_TIMEOUT_MS,
): Promise<Array<{ ibgeCode: string; name: string }>> {
  const uf = ufSigla.trim().toUpperCase();
  const url = `${IBGE_LOCALITIES_BASE_URL}/estados/${uf}/municipios?orderBy=nome`;
  const data = await fetchJsonWithTimeout<IbgeMunicipalityResponse[]>(
    url,
    timeoutMs,
  );

  return data.map((item) => ({
    ibgeCode: String(item.id),
    name: item.nome,
  }));
}
