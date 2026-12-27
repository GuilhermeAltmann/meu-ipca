import {
  BRAZIL_STATES,
  OFFLINE_FALLBACK_CITIES_BY_UF,
  getBrazilStateBySigla,
} from '@/data/brazilStates';
import {
  IPCA_GENERAL_CODE,
  IPCA_GROUPS,
  getIpcaGroupById,
} from '@/data/ipcaGroups';

describe('brazilStates and ipcaGroups datasets', () => {
  it('contains all 27 Brazilian states with unique siglas and IBGE UF codes', () => {
    expect(BRAZIL_STATES).toHaveLength(27);

    const siglas = new Set(BRAZIL_STATES.map((s) => s.sigla));
    const ufCodes = new Set(BRAZIL_STATES.map((s) => s.ibgeUfCode));
    expect(siglas.size).toBe(27);
    expect(ufCodes.size).toBe(27);
  });

  it('defines exactly 16 official IBGE IPCA areas (10 N7 + 6 N6)', () => {
    const withArea = BRAZIL_STATES.filter((s) => s.ipcaArea !== undefined);
    const n7Areas = withArea.filter((s) => s.ipcaArea?.level === 'N7');
    const n6Areas = withArea.filter((s) => s.ipcaArea?.level === 'N6');

    expect(withArea).toHaveLength(16);
    expect(n7Areas).toHaveLength(10);
    expect(n6Areas).toHaveLength(6);
  });

  it('provides offline fallback cities including the capital for every UF', () => {
    for (const state of BRAZIL_STATES) {
      const cities = OFFLINE_FALLBACK_CITIES_BY_UF[state.sigla];
      expect(cities).toBeDefined();
      expect(cities?.length).toBeGreaterThanOrEqual(1);
      expect(cities?.some((c) => c.ibgeCode === state.capitalIbgeCode)).toBe(true);
    }

    expect(getBrazilStateBySigla('sp')?.nome).toBe('São Paulo');
    expect(getBrazilStateBySigla('XX')).toBeUndefined();
  });

  it('defines the 9 official IPCA groups and general index code 7169', () => {
    expect(IPCA_GENERAL_CODE).toBe('7169');
    expect(IPCA_GROUPS).toHaveLength(9);

    const ids = IPCA_GROUPS.map((g) => g.id);
    expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(getIpcaGroupById(1).ibgeCode).toBe('7170');
    expect(getIpcaGroupById(9).ibgeCode).toBe('7786');
  });
});
