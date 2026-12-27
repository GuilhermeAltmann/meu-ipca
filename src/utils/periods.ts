const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

const MONTH_LONG_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const PERIOD_REGEX = /^(\d{4})(0[1-9]|1[0-2])$/;

export function isValidPeriod(period: string): boolean {
  return PERIOD_REGEX.test(period);
}

function parsePeriodParts(period: string): { year: number; month: number } {
  const match = PERIOD_REGEX.exec(period);
  if (!match) {
    throw new Error(`Invalid YYYYMM period: "${period}"`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

function toPeriodString(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}${String(month).padStart(2, '0')}`;
}

export function previousPeriod(period: string): string {
  const { year, month } = parsePeriodParts(period);
  if (month === 1) {
    return toPeriodString(year - 1, 12);
  }
  return toPeriodString(year, month - 1);
}

export function nextPeriod(period: string): string {
  const { year, month } = parsePeriodParts(period);
  if (month === 12) {
    return toPeriodString(year + 1, 1);
  }
  return toPeriodString(year, month + 1);
}

export function generatePeriodRange(endPeriod: string, months: number): string[] {
  parsePeriodParts(endPeriod);
  if (!Number.isInteger(months) || months <= 0) {
    return [];
  }

  const periods: string[] = [];
  let current = endPeriod;
  for (let i = 0; i < months; i += 1) {
    periods.push(current);
    current = previousPeriod(current);
  }
  return periods.reverse();
}

export function getYtdPeriods(endPeriod: string): string[] {
  const { year, month } = parsePeriodParts(endPeriod);
  const periods: string[] = [];
  for (let m = 1; m <= month; m += 1) {
    periods.push(toPeriodString(year, m));
  }
  return periods;
}

export function formatPeriodShort(period: string): string {
  const { year, month } = parsePeriodParts(period);
  const monthLabel = MONTH_SHORT_PT[month - 1];
  return `${monthLabel}/${year}`;
}

export function formatPeriodLong(period: string): string {
  const { year, month } = parsePeriodParts(period);
  const monthLabel = MONTH_LONG_PT[month - 1];
  return `${monthLabel} de ${year}`;
}
