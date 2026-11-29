import type { MarketHistory } from '@/store/marketStore';

interface SparklineProps {
    data: MarketHistory[];
    width?: number;
    height?: number;
    className?: string;
}

/** Tiny dependency-free SVG line. Colored by direction over the visible window. */
export function Sparkline({ data, width = 64, height = 20, className }: SparklineProps) {
    if (data.length < 2) {
        return (
            <svg width={width} height={height} className={className} aria-hidden="true">
                <line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="currentColor" strokeOpacity="0.25" strokeDasharray="2 3" />
            </svg>
        );
    }
    const prices = data.map(d => d.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || 1;
    const pad = 2;
    const points = data
        .map((d, i) => {
            const x = (i / (data.length - 1)) * (width - pad * 2) + pad;
            const y = height - pad - ((d.price - min) / span) * (height - pad * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
    const up = prices[prices.length - 1] >= prices[0];
    return (
        <svg width={width} height={height} className={className} aria-hidden="true">
            <polyline fill="none" strokeWidth="1.5" stroke={up ? '#00ff7d' : '#ef4444'} points={points} />
        </svg>
    );
}
