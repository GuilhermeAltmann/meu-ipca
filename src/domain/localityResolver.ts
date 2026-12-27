import { getBrazilStateBySigla } from '@/data/brazilStates';
import type { ResolvedLocality } from '@/types/domain';

const NATIONAL_LOCALITY_BASE = {
  level: 'N1',
  code: '1',
  queryParam: 'N1[all]',
  label: 'Brasil (Média Nacional)',
} as const;

export function resolveIpcaLocality(
  ufSigla: string,
  cityIbgeCode: string,
  preferNationalFallback = false,
): ResolvedLocality {
  const normalizedUf = ufSigla.trim().toUpperCase();
  const normalizedCityCode = cityIbgeCode.trim();

  if (preferNationalFallback) {
    return {
      ...NATIONAL_LOCALITY_BASE,
      matchType: 'national_manual',
      explanationText:
        'Você escolheu usar sempre a média nacional (Brasil) do IBGE como referência.',
    };
  }

  const state = getBrazilStateBySigla(normalizedUf);

  if (!state || !state.ipcaArea) {
    const ufLabel = state ? state.sigla : normalizedUf || 'sua região';
    return {
      ...NATIONAL_LOCALITY_BASE,
      matchType: 'national_fallback',
      explanationText: `O IBGE não publica IPCA exclusivo para ${ufLabel}. Usamos a média nacional (Brasil) como referência — você pode lançar seus preços locais para maior precisão.`,
    };
  }

  const { level, code, label } = state.ipcaArea;
  const queryParam = `${level}[${code}]`;
  const isCapital = normalizedCityCode === state.capitalIbgeCode;

  if (isCapital) {
    return {
      level,
      code,
      queryParam,
      label,
      matchType: 'exact',
      explanationText: `Cobertura oficial direta do IBGE (${label}).`,
    };
  }

  return {
    level,
    code,
    queryParam,
    label,
    matchType: 'state_proxy',
    explanationText: `Referência IBGE: ${label} — região oficial mais próxima da sua cidade.`,
  };
}
