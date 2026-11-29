import type { MarketHistory } from '@/store/marketStore';

/** Change in YES price since the first tick this session, in percentage points. null if there's no history yet. */
export function sessionDelta(history: MarketHistory[], current: number): number | null {
    if (history.length < 2) return null;
    const d = (current - history[0].price) * 100;
    return Number.isFinite(d) ? d : null;
}

export function formatDelta(delta: number | null): string {
    if (delta === null) return '--';
    const sign = delta > 0 ? '+' : '';
    return `${sign}${delta.toFixed(1)}`;
}

/** "3d", "5h", "ENDED" ... and whether it's closing within 24h. */
export function closingIn(endDate: string, now = Date.now()): { label: string; soon: boolean; ended: boolean } {
    const t = new Date(endDate).getTime();
    if (Number.isNaN(t)) return { label: '--', soon: false, ended: false };
    const ms = t - now;
    if (ms <= 0) return { label: 'ENDED', soon: false, ended: true };
    const h = ms / 3_600_000;
    if (h < 1) return { label: `${Math.max(1, Math.round(ms / 60_000))}m`, soon: true, ended: false };
    if (h < 24) return { label: `${Math.round(h)}h`, soon: true, ended: false };
    return { label: `${Math.round(h / 24)}d`, soon: false, ended: false };
}
