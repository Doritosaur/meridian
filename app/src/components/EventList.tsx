'use client';

import { useRef, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useShallow } from 'zustand/react/shallow';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Search, MapPin, TrendingUp, Clock, Globe, WifiOff } from 'lucide-react';
import { useSplitViewStore } from '../store/splitViewStore';
import { useMarketStore } from '../store/marketStore';
import { useAuthStore } from '../store/authStore';
import { useEventGroups, usePinToggle, useHotkeys, type EventGroup } from '@/hooks';
import { formatMoney } from '../utils/mapHelpers';
import { formatSlug } from '../utils/formatters';
import { closingIn, formatDelta, sessionDelta } from '../utils/marketStats';
import { eventPath } from '@/lib/routes';
import { Sparkline } from './ui/sparkline';
import { PriceCell } from './PriceCell';
import { UI_CONFIG } from '@/config';

export function EventList() {
    const {
        hoveredEventId,
        setHovered,
        pinnedOnlyFilter,
        searchQuery,
        setSearchQuery,
        sortBy,
        setSortBy,
        togglePinnedOnlyFilter,
        geoLevel,
        geoFilter,
        clearGeoFilter,
    } = useSplitViewStore(useShallow(s => ({
        hoveredEventId: s.hoveredEventId,
        setHovered: s.setHovered,
        pinnedOnlyFilter: s.pinnedOnlyFilter,
        searchQuery: s.searchQuery,
        setSearchQuery: s.setSearchQuery,
        sortBy: s.sortBy,
        setSortBy: s.setSortBy,
        togglePinnedOnlyFilter: s.togglePinnedOnlyFilter,
        geoLevel: s.geoLevel,
        geoFilter: s.geoFilter,
        clearGeoFilter: s.clearGeoFilter,
    })));

    const parentRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const router = useRouter();
    const params = useParams<{ slug?: string }>();
    const selectedKey = params.slug ? decodeURIComponent(params.slug) : null;

    const isInitialized = useMarketStore(s => s.isInitialized);
    const status = useAuthStore(s => s.status);
    const { toggle } = usePinToggle();
    const [cursor, setCursor] = useState(0);

    // Use shared hook for event grouping with all filters
    const filteredEvents = useEventGroups({ sortBy });

    // Virtual list setup
    const virtualizer = useVirtualizer({
        count: filteredEvents.length,
        getScrollElement: () => parentRef.current,
        estimateSize: () => UI_CONFIG.virtualList.rowHeight,
        overscan: UI_CONFIG.virtualList.overscan,
    });

    // Navigate to the event's own route (deep-linkable)
    const handleEventClick = useCallback((event: EventGroup) => {
        router.push(eventPath(event.id));
    }, [router]);

    const handleEventHover = useCallback((conditionId: string | null) => {
        setHovered(conditionId);
    }, [setHovered]);

    // Keep the keyboard cursor inside the list as filters change
    const maxCursor = Math.max(0, filteredEvents.length - 1);
    const safeCursor = Math.min(cursor, maxCursor);
    useEffect(() => {
        if (cursor !== safeCursor) setCursor(safeCursor);
    }, [cursor, safeCursor]);

    // Keyboard: j/k move, Enter opens, p pins, / focuses search
    useHotkeys({
        j: () => {
            const next = Math.min(maxCursor, safeCursor + 1);
            setCursor(next);
            virtualizer.scrollToIndex(next);
        },
        k: () => {
            const next = Math.max(0, safeCursor - 1);
            setCursor(next);
            virtualizer.scrollToIndex(next);
        },
        Enter: () => { const e = filteredEvents[safeCursor]; if (e) handleEventClick(e); },
        p: () => { const e = filteredEvents[safeCursor]; if (e) toggle(e.primaryMarket.conditionId); },
        '/': () => searchRef.current?.focus(),
    });

    return (
        <div className="h-full flex flex-col bg-black font-mono">
            {/* Header */}
            <div className="p-4 border-b border-primary/30 shrink-0">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
                        Events //
                    </h2>
                    <div className="flex items-center gap-2">
                        {(geoFilter.country || geoFilter.state) && (
                            <button
                                onClick={clearGeoFilter}
                                aria-label="Clear geographic filter"
                                className="flex items-center gap-1 text-[11px] text-primary/80 border border-primary/30 px-2 py-0.5 hover:border-primary hover:bg-primary/10 transition-colors"
                            >
                                <Globe className="w-3 h-3" />
                                {geoFilter.state || geoFilter.country}
                                <span className="text-destructive ml-1">✕</span>
                            </button>
                        )}
                        <span className="text-[11px] text-primary border border-primary px-2 py-0.5">
                            {filteredEvents.length} {geoLevel === 'world' ? 'EVENTS' : geoLevel.toUpperCase()}
                        </span>
                    </div>
                </div>

                {/* Search */}
                <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/65" />
                    <input
                        ref={searchRef}
                        aria-label="Search events"
                        type="text"
                        placeholder="Search events...  ( / )"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); }}
                        className="w-full bg-black border border-primary/30 text-primary text-sm pl-10 pr-4 py-2 focus:border-primary outline-none placeholder:text-primary/65"
                    />
                </div>

                {/* Filters & Sort */}
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={togglePinnedOnlyFilter}
                        aria-pressed={pinnedOnlyFilter}
                        className={`flex items-center gap-1.5 text-[11px] uppercase px-2 py-1 border transition-colors ${pinnedOnlyFilter
                            ? 'bg-primary text-black border-primary'
                            : 'text-primary/70 border-primary/30 hover:border-primary'
                            }`}
                    >
                        <MapPin className="w-3 h-3" />
                        Pinned
                    </button>

                    <div className="flex items-center gap-1 ml-auto">
                        <span className="text-[11px] text-primary/65 uppercase">Sort:</span>
                        {(['volume', 'recent', 'closingSoon'] as const).map((s) => (
                            <button
                                key={s}
                                onClick={() => setSortBy(s)}
                                aria-pressed={sortBy === s}
                                className={`text-[11px] uppercase px-2 py-1 border transition-colors ${sortBy === s
                                    ? 'bg-primary text-black border-primary'
                                    : 'text-primary/70 border-primary/30 hover:border-primary'
                                    }`}
                            >
                                {s === 'volume' && <TrendingUp className="w-3 h-3 inline mr-1" />}
                                {s === 'closingSoon' && <Clock className="w-3 h-3 inline mr-1" />}
                                {s === 'volume' ? 'Vol' : s === 'closingSoon' ? 'Ends' : 'New'}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Virtual List */}
            <div ref={parentRef} className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-black">
                {status === 'Disconnected' && (
                    <div role="status" className="flex items-center gap-2 px-4 py-2 text-[11px] text-destructive border-b border-destructive/30 bg-destructive/10">
                        <WifiOff className="w-3 h-3" /> DISCONNECTED - RETRYING... DATA MAY BE STALE
                    </div>
                )}
                {!isInitialized ? (
                    <div aria-busy="true" aria-label="Loading events">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-primary/10 animate-pulse">
                                <div className="w-10 h-10 bg-primary/10" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 w-3/4 bg-primary/10" />
                                    <div className="h-2 w-1/2 bg-primary/10" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filteredEvents.length === 0 ? (
                    <div className="text-center text-primary/65 py-10 text-xs space-y-3">
                        <p>&gt; NO_EVENTS_FOUND...</p>
                        <p className="text-[11px] text-primary/65">
                            {pinnedOnlyFilter ? 'Nothing pinned yet. Open an event and press PIN.' : 'Try clearing search, filters, or zooming the map out.'}
                        </p>
                    </div>
                ) : (
                    <div
                        style={{
                            height: `${virtualizer.getTotalSize()}px`,
                            width: '100%',
                            position: 'relative',
                        }}
                    >
                        {virtualizer.getVirtualItems().map((virtualRow) => {
                            const event = filteredEvents[virtualRow.index];
                            const isHovered = event.markets.some(m => m.conditionId === hoveredEventId);
                            const isSelected = event.id === selectedKey;
                            const isCursor = virtualRow.index === safeCursor;
                            const m = event.primaryMarket;
                            const delta = sessionDelta(m.history, m.yesPrice);
                            const closing = closingIn(m.endDate);
                            return (
                                <div
                                    key={event.id}
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: `${virtualRow.size}px`,
                                        transform: `translateY(${virtualRow.start}px)`,
                                    }}
                                >
                                    <Link
                                        href={eventPath(event.id)}
                                        onMouseEnter={() => handleEventHover(m.conditionId)}
                                        onMouseLeave={() => handleEventHover(null)}
                                        onFocus={() => setCursor(virtualRow.index)}
                                        aria-current={isSelected ? 'page' : undefined}
                                        className={`block w-full h-full px-4 py-3 border-b border-primary/10 text-left transition-colors ${isSelected
                                            ? 'bg-primary/20 border-l-2 border-l-primary'
                                            : isHovered
                                                ? 'bg-primary/10'
                                                : 'hover:bg-primary/5'
                                            } ${isCursor ? 'shadow-[inset_2px_0_0_0_var(--primary)]' : ''}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={m.image}
                                                alt=""
                                                className="w-10 h-10 rounded-sm bg-neutral-800 object-cover shrink-0"
                                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                                            />

                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs text-primary line-clamp-1 font-medium">
                                                    {formatSlug(m.eventSlug || m.slug)}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1 text-[11px] text-primary/70">
                                                    <span className="font-bold text-primary">{formatMoney(event.totalVolume)}</span>
                                                    <span className="opacity-70">VOL</span>
                                                    <span className="text-primary/65">|</span>
                                                    <span className={closing.soon ? 'text-yellow-400' : closing.ended ? 'text-destructive' : ''}>
                                                        {closing.label}
                                                    </span>
                                                    {event.markets.length > 1 && (
                                                        <>
                                                            <span className="text-primary/65">|</span>
                                                            <span>{event.markets.length} mkts</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="shrink-0 flex flex-col items-end gap-0.5">
                                                <div className="flex items-center gap-2">
                                                    <Sparkline data={m.history} className="text-primary" />
                                                    <PriceCell price={m.yesPrice} className="text-xs font-bold text-primary px-1" />
                                                </div>
                                                <span
                                                    className={`text-[11px] ${delta === null ? 'text-primary/65' : delta >= 0 ? 'text-[#00ff7d]' : 'text-destructive'}`}
                                                    title="YES price change since this session started"
                                                >
                                                    {formatDelta(delta)}
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
