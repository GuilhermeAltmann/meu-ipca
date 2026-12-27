import {
  formatBrl,
  formatPercent,
  formatPp,
  normalizeSearchText,
  parseBrlInput,
} from '@/utils/formatters';
import { parseIbgeNumericValue } from '@/utils/ibgeParser';
import {
  formatPeriodLong,
  formatPeriodShort,
  generatePeriodRange,
  getYtdPeriods,
  isValidPeriod,
  nextPeriod,
  previousPeriod,
} from '@/utils/periods';

describe('periods utilities', () => {
  it('handles previousPeriod and nextPeriod including year transitions', () => {
    expect(previousPeriod('202601')).toBe('202512');
    expect(previousPeriod('202611')).toBe('202610');
    expect(nextPeriod('202612')).toBe('202701');
    expect(nextPeriod('202605')).toBe('202606');
  });

  it('generates chronological period ranges and YTD lists', () => {
    expect(generatePeriodRange('202602', 4)).toEqual([
      '202511',
      '202512',
      '202601',
      '202602',
    ]);
    expect(generatePeriodRange('202611', 0)).toEqual([]);
    expect(getYtdPeriods('202604')).toEqual([
      '202601',
      '202602',
      '202603',
      '202604',
    ]);
    expect(getYtdPeriods('202601')).toEqual(['202601']);
  });

  it('formats periods in short and long pt-BR', () => {
    expect(formatPeriodShort('202611')).toBe('Nov/2026');
    expect(formatPeriodShort('202601')).toBe('Jan/2026');
    expect(formatPeriodLong('202611')).toBe('Novembro de 2026');
    expect(formatPeriodLong('202603')).toBe('Março de 2026');
  });

  it('validates YYYYMM format and throws on invalid period', () => {
    expect(isValidPeriod('202611')).toBe(true);
    expect(isValidPeriod('202613')).toBe(false);
    expect(isValidPeriod('202600')).toBe(false);
    expect(isValidPeriod('abc')).toBe(false);
    expect(() => previousPeriod('202613')).toThrow();
  });
});

describe('formatters utilities', () => {
  it('formats percentages and percentage points in pt-BR', () => {
    expect(formatPercent(0.42)).toBe('+0,42%');
    expect(formatPercent(0.42, false)).toBe('0,42%');
    expect(formatPercent(-0.18)).toBe('-0,18%');
    expect(formatPercent(0)).toBe('0,00%');
    expect(formatPercent(-0.001)).toBe('0,00%');
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(Number.NaN)).toBe('—');

    expect(formatPp(0.19)).toBe('+0,19 p.p.');
    expect(formatPp(-0.09)).toBe('-0,09 p.p.');
    expect(formatPp(0)).toBe('0,00 p.p.');
    expect(formatPp(null)).toBe('—');
  });

  it('formats BRL currency consistently', () => {
    expect(formatBrl(1250)).toBe('R$ 1.250,00');
    expect(formatBrl(45.9)).toBe('R$ 45,90');
    expect(formatBrl(0)).toBe('R$ 0,00');
    expect(formatBrl(1234567.89)).toBe('R$ 1.234.567,89');
  });

  it('parses Brazilian and dot-decimal currency inputs safely', () => {
    expect(parseBrlInput('1250,50')).toBe(1250.5);
    expect(parseBrlInput('1.250,50')).toBe(1250.5);
    expect(parseBrlInput('1250.50')).toBe(1250.5);
    expect(parseBrlInput('R$ 45,90')).toBe(45.9);
    expect(parseBrlInput(' 0 ')).toBe(0);
    expect(parseBrlInput('1.000.000')).toBe(1000000);
    expect(parseBrlInput('')).toBeNull();
    expect(parseBrlInput('-10,00')).toBeNull();
    expect(parseBrlInput('abc')).toBeNull();
    expect(parseBrlInput('12,34,56')).toBeNull();
  });

  it('normalizes search text removing accents and casing', () => {
    expect(normalizeSearchText('  Café Moído — São Paulo  ')).toBe(
      'cafe moido — sao paulo',
    );
    expect(normalizeSearchText('Açúcar & Maçã')).toBe('acucar & maca');
  });
});

describe('IBGE numeric value parser', () => {
  it('converts "-" to 0 and "..", "...", "X", empty, null, undefined to null', () => {
    expect(parseIbgeNumericValue('-')).toBe(0);
    expect(parseIbgeNumericValue('..')).toBeNull();
    expect(parseIbgeNumericValue('...')).toBeNull();
    expect(parseIbgeNumericValue('X')).toBeNull();
    expect(parseIbgeNumericValue('x')).toBeNull();
    expect(parseIbgeNumericValue('')).toBeNull();
    expect(parseIbgeNumericValue('   ')).toBeNull();
    expect(parseIbgeNumericValue(null)).toBeNull();
    expect(parseIbgeNumericValue(undefined)).toBeNull();
  });

  it('parses valid positive, negative, and zero numeric strings', () => {
    expect(parseIbgeNumericValue('1.70')).toBe(1.7);
    expect(parseIbgeNumericValue('-0.32')).toBe(-0.32);
    expect(parseIbgeNumericValue('0.00')).toBe(0);
    expect(parseIbgeNumericValue('-0.00')).toBe(0);
    expect(parseIbgeNumericValue(' 2,45 ')).toBe(2.45);
    expect(parseIbgeNumericValue('invalido')).toBeNull();
  });
});
