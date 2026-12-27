function formatPtBrNumber(value: number, fractionDigits = 2): string {
  const safeValue = Object.is(value, -0) ? 0 : value;
  const fixed = Math.abs(safeValue).toFixed(fractionDigits);
  const [intPart = '0', decPart] = fixed.split('.');
  const withThousands = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart !== undefined ? `${withThousands},${decPart}` : withThousands;
}

export function formatPercent(
  value: number | null | undefined,
  showPlusSign = true,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  const rounded = Math.round(value * 100) / 100;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = normalized > 0 ? (showPlusSign ? '+' : '') : normalized < 0 ? '-' : '';
  return `${sign}${formatPtBrNumber(normalized, 2)}%`;
}

export function formatPp(
  value: number | null | undefined,
  showPlusSign = true,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  const rounded = Math.round(value * 100) / 100;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = normalized > 0 ? (showPlusSign ? '+' : '') : normalized < 0 ? '-' : '';
  return `${sign}${formatPtBrNumber(normalized, 2)} p.p.`;
}

export function formatBrl(value: number): string {
  if (!Number.isFinite(value)) {
    return 'R$ 0,00';
  }
  const sign = value < 0 ? '-' : '';
  return `${sign}R$ ${formatPtBrNumber(value, 2)}`;
}

/**
 * Parses Brazilian or standard decimal currency input into a non-negative number.
 * Accepts formats like "1250,50", "1.250,50", "1250.50", "R$ 45,90", "1,250.50".
 * Returns null for empty, invalid, or negative strings.
 */
export function parseBrlInput(raw: string): number | null {
  const cleaned = raw
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();

  if (cleaned.length === 0 || cleaned.startsWith('-')) {
    return null;
  }

  if (!/^[\d.,]+$/.test(cleaned)) {
    return null;
  }

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized: string;

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Brazilian format: 1.250,50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,250.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    // Only comma(s): treat last comma as decimal separator unless multiple commas are thousands
    const commaCount = (cleaned.match(/,/g) ?? []).length;
    if (commaCount > 1) {
      return null;
    }
    normalized = cleaned.replace(',', '.');
  } else if (lastDot !== -1) {
    // Only dot(s): if multiple dots, treat as thousands separator (e.g. 1.000.000)
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      const parts = cleaned.split('.');
      const validThousands = parts
        .slice(1)
        .every((part) => part.length === 3);
      if (!validThousands) {
        return null;
      }
      normalized = cleaned.replace(/\./g, '');
    } else {
      normalized = cleaned;
    }
  } else {
    normalized = cleaned;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
