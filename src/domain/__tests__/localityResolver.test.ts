import { resolveIpcaLocality } from '@/domain/localityResolver';

describe('resolveIpcaLocality', () => {
  it('resolves capital of an N7 metropolitan area as exact match', () => {
    const result = resolveIpcaLocality('SP', '3550308');
    expect(result).toEqual({
      level: 'N7',
      code: '3501',
      queryParam: 'N7[3501]',
      label: 'RM São Paulo - SP',
      matchType: 'exact',
      explanationText: 'Cobertura oficial direta do IBGE (RM São Paulo - SP).',
    });
  });

  it('resolves interior city of an N7 state as state_proxy', () => {
    const result = resolveIpcaLocality('sp', '3509502'); // Campinas
    expect(result.level).toBe('N7');
    expect(result.code).toBe('3501');
    expect(result.queryParam).toBe('N7[3501]');
    expect(result.label).toBe('RM São Paulo - SP');
    expect(result.matchType).toBe('state_proxy');
    expect(result.explanationText).toContain('RM São Paulo - SP');
  });

  it('resolves capital of an N6 municipality state as exact match', () => {
    const result = resolveIpcaLocality('DF', '5300108');
    expect(result).toEqual({
      level: 'N6',
      code: '5300108',
      queryParam: 'N6[5300108]',
      label: 'Brasília - DF',
      matchType: 'exact',
      explanationText: 'Cobertura oficial direta do IBGE (Brasília - DF).',
    });
  });

  it('resolves interior city of an N6 state as state_proxy', () => {
    const result = resolveIpcaLocality('GO', '5201405'); // Aparecida de Goiânia
    expect(result.level).toBe('N6');
    expect(result.code).toBe('5208707');
    expect(result.queryParam).toBe('N6[5208707]');
    expect(result.label).toBe('Goiânia - GO');
    expect(result.matchType).toBe('state_proxy');
  });

  it('falls back to national N1[all] for UFs without regional IBGE IPCA', () => {
    const result = resolveIpcaLocality('SC', '4205407');
    expect(result.level).toBe('N1');
    expect(result.code).toBe('1');
    expect(result.queryParam).toBe('N1[all]');
    expect(result.label).toBe('Brasil (Média Nacional)');
    expect(result.matchType).toBe('national_fallback');
    expect(result.explanationText).toContain('SC');
  });

  it('honors preferNationalFallback=true even for states with exact N7/N6 coverage', () => {
    const result = resolveIpcaLocality('SP', '3550308', true);
    expect(result.level).toBe('N1');
    expect(result.code).toBe('1');
    expect(result.queryParam).toBe('N1[all]');
    expect(result.label).toBe('Brasil (Média Nacional)');
    expect(result.matchType).toBe('national_manual');
  });
});
