'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Fuse from 'fuse.js';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useMarketStore } from '@/store/marketStore';
import { useSplitViewStore } from '@/store/splitViewStore';
import { useUIStore } from '@/store/uiStore';
import { eventPath, getEventKey } from '@/lib/routes';
import { formatSlug } from '@/utils/formatters';
import { formatMoney } from '@/utils/mapHelpers';
import { toNumber } from '@/utils/numbers';
import { ZONES } from './ZoneFilter';

interface Item {
    id: string;
    group: 'Events' | 'Zones' | 'Actions';
    label: string;
    hint?: string;
    run: () => void;
}

const MAX_EVENT_RESULTS = 8;

/** Ctrl/Cmd+K: jump to an event, fly to a zone, or toggle common settings. */
export function CommandPalette() {
    const router = useRouter();
    const open = useUIStore(s => s.paletteOpen);
    const setOpen = useUIStore(s => s.setPaletteOpen);
    const marketMap = useMarketStore(s => s.marketMap);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLDivElement>(null);

    // Global shortcut
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                useUIStore.getState().setPaletteOpen(!useUIStore.getState().paletteOpen);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Only index events while the palette is open
    const events = useMemo(() => {
        if (!open) return [];
        const groups = new Map<string, { key: string; title: string; question: string; volume: number }>();
        marketMap.forEach(m => {
            const key = getEventKey(m);
            const g = groups.get(key);
            if (g) g.volume += toNumber(m.volume);
            else groups.set(key, { key, title: formatSlug(m.eventSlug || m.slug), question: m.question ?? '', volume: toNumber(m.volume) });
        });
        return Array.from(groups.values()).sort((a, b) => b.volume - a.volume);
    }, [marketMap, open]);

    const fuse = useMemo(
        () => new Fuse(events, { keys: ['title', 'question'], threshold: 0.35, ignoreLocation: true }),
        [events],
    );

    const close = () => {
        setOpen(false);
        setQuery('');
        setActive(0);
    };

    const items = useMemo<Item[]>(() => {
        const go = (fn: () => void) => () => { fn(); close(); };
        const ui = useUIStore.getState();
        const split = useSplitViewStore.getState();

        const actions: Item[] = [
            { id: 'a-home', group: 'Actions', label: 'Go to events', run: go(() => router.push('/')) },
            { id: 'a-signals', group: 'Actions', label: 'Go to signals', run: go(() => router.push('/signals')) },
            { id: 'a-pinned', group: 'Actions', label: 'Toggle pinned-only filter', run: go(() => split.togglePinnedOnlyFilter()) },
            { id: 'a-panel', group: 'Actions', label: 'Toggle side panel', run: go(() => ui.setPanelCollapsed(!ui.panelCollapsed)) },
        ];
        const zones: Item[] = ZONES.map(z => ({
            id: `z-${z.id}`,
            group: 'Zones' as const,
            label: z.name,
            hint: 'fly to',
            run: go(() => {
                window.dispatchEvent(new CustomEvent('map-flyto', { detail: { lng: z.lng, lat: z.lat, zoom: z.zoom } }));
                if (z.id === 'global') split.clearGeoFilter();
                else split.setGeoFilter({ zone: z.id, country: undefined, state: undefined });
            }),
        }));
        const toEvent = (e: typeof events[number]): Item => ({
            id: `e-${e.key}`,
            group: 'Events',
            label: e.title,
            hint: formatMoney(e.volume),
            run: go(() => router.push(eventPath(e.key))),
        });

        const q = query.trim();
        if (!q) return [...events.slice(0, 5).map(toEvent), ...actions, ...zones];

        const lc = q.toLowerCase();
        const match = (i: Item) => i.label.toLowerCase().includes(lc);
        return [
            ...fuse.search(q, { limit: MAX_EVENT_RESULTS }).map(r => toEvent(r.item)),
            ...actions.filter(match),
            ...zones.filter(match),
        ];
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, events, fuse, router]);

    const safeActive = Math.min(active, Math.max(0, items.length - 1));

    useEffect(() => {
        listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [safeActive, items]);

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(items.length - 1, safeActive + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, safeActive - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); items[safeActive]?.run(); }
    };

    let lastGroup = '';
    return (
        <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
            <DialogContent
                showCloseButton={false}
                className="bg-black border-2 border-primary text-primary font-mono p-0 gap-0 sm:max-w-xl top-[20%] translate-y-0"
            >
                <DialogTitle className="sr-only">Command palette</DialogTitle>
                <DialogDescription className="sr-only">Search events, zones and actions</DialogDescription>
                <div className="flex items-center gap-2 px-3 border-b border-primary/30">
                    <Search className="w-4 h-4 text-primary/65" />
                    <input
                        autoFocus
                        value={query}
                        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                        onKeyDown={onKeyDown}
                        placeholder="Search events, zones, actions..."
                        aria-label="Command palette search"
                        className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-primary/65"
                    />
                    <kbd className="text-[10px] text-primary/65 border border-primary/30 px-1">ESC</kbd>
                </div>
                <div ref={listRef} role="listbox" className="max-h-80 overflow-y-auto py-1">
                    {items.length === 0 && <p className="px-4 py-6 text-center text-xs text-primary/65">&gt; NO_MATCHES</p>}
                    {items.map((item, i) => {
                        const header = item.group !== lastGroup ? item.group : null;
                        lastGroup = item.group;
                        return (
                            <div key={item.id}>
                                {header && <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-widest text-primary/65">{header}</div>}
                                <button
                                    role="option"
                                    aria-selected={i === safeActive}
                                    data-active={i === safeActive}
                                    onMouseMove={() => setActive(i)}
                                    onClick={item.run}
                                    className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left text-xs ${i === safeActive ? 'bg-primary text-black' : 'hover:bg-primary/10'}`}
                                >
                                    <span className="truncate">{item.label}</span>
                                    {item.hint && <span className={`shrink-0 text-[11px] ${i === safeActive ? 'text-black/70' : 'text-primary/65'}`}>{item.hint}</span>}
                                </button>
                            </div>
                        );
                    })}
                </div>
                <div className="flex gap-4 px-4 py-2 border-t border-primary/20 text-[10px] text-primary/65">
                    <span>↑↓ navigate</span><span>↵ select</span><span>j/k list</span><span>p pin</span><span>/ search</span>
                </div>
            </DialogContent>
        </Dialog>
    );
}
