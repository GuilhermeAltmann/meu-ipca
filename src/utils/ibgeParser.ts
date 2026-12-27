const IBGE_NULL_SENTINELS = new Set(['..', '...', 'X', 'x']);

/**
 * Parses raw IBGE API v3 string values according to official IBGE conventions:
 * - "-" -> 0 (exact numeric zero, not rounding)
 * - "..", "...", "X", "", null, undefined -> null (NEVER 0)
 * - numeric string (e.g. "-0.32", "1.70") -> number
 */
export function parseIbgeNumericValue(
  raw: string | number | null | undefined,
): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed === '-') {
    return 0;
  }

  if (IBGE_NULL_SENTINELS.has(trimmed)) {
    return null;
  }

  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Object.is(parsed, -0) ? 0 : parsed;
}
