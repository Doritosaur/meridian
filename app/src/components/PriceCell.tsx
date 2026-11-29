'use client';

import { useState } from 'react';

/** Renders a price in cents and flashes green/red for a moment whenever the value changes. */
export function PriceCell({ price, className = '' }: { price: number; className?: string }) {
    const [flash, setFlash] = useState<{ prev: number; dir: 'up' | 'down' | null; n: number }>({
        prev: price,
        dir: null,
        n: 0,
    });

    // Derived-state pattern: adjust state during render when the prop changes (no effect, no ref reads)
    if (flash.prev !== price) {
        setFlash({ prev: price, dir: price > flash.prev ? 'up' : 'down', n: flash.n + 1 });
    }

    return (
        <span
            key={flash.n}
            className={`${className} ${flash.dir === 'up' ? 'flash-up' : flash.dir === 'down' ? 'flash-down' : ''}`}
        >
            {Number.isFinite(price) ? `${(price * 100).toFixed(0)}¢` : '--'}
        </span>
    );
}
