/** Parses numbers or numeric strings ("1234.5"); returns `fallback` for NaN, Infinity, null or junk. */
export function toNumber(value: unknown, fallback = 0): number {
    const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
    return Number.isFinite(n) ? n : fallback;
}
