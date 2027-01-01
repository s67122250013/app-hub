/** Coerces Postgres NUMERIC strings or nullable values safely to finite number. */
export function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Converts Baht amount to integer satang to prevent floating-point drift. */
export function toSatang(baht: unknown): number {
  return Math.round(toNumber(baht) * 100);
}

/** Converts integer satang back to Baht number. */
export function fromSatang(satang: number): number {
  return satang / 100;
}

/** Formats Baht currency with ฿ symbol and 2 decimal places (or compact whole when requested). */
export function formatCurrency(baht: unknown, options?: { compact?: boolean; showSign?: boolean }): string {
  const satang = toSatang(baht);
  const absVal = Math.abs(satang) / 100;
  const isWhole = satang % 100 === 0;
  const useTwoDecimals = options?.compact ? !isWhole : true;

  const formatted = absVal.toLocaleString('th-TH', {
    minimumFractionDigits: useTwoDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });

  if (satang < 0) return `-฿${formatted}`;
  if (options?.showSign && satang > 0) return `+฿${formatted}`;
  return `฿${formatted}`;
}

/** Formats numeric quantities such as absence amounts or quotas cleanly (e.g., 1, 0.5, 2.25). */
export function formatAmount(value: unknown): string {
  const n = toNumber(value);
  return n.toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/** Parses user decimal input strictly; returns null if invalid or non-positive. */
export function parsePositiveDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/** Parses decimal input allowing zero or negative (for wallet initial balance). */
export function parseSignedDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

/** Generates a safe UUID string for client-side checklist item IDs. */
export function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
