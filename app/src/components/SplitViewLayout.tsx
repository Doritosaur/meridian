import { useCallback, useRef, type ReactNode } from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useUIStore, PANEL_MIN, PANEL_MAX } from '../store/uiStore';
import { MapController } from './MapController';
import { FilterBar } from './FilterBar'; // Changed from TagFilter
// import { MarketSearch } from './MarketSearch';
import { ZoneFilter } from './ZoneFilter';
import { useSplitViewStore } from '../store/splitViewStore';

export function SplitViewLayout({ children }: { children: ReactNode }) {
    const geoLevel = useSplitViewStore(s => s.geoLevel);
    const geoFilter = useSplitViewStore(s => s.geoFilter);
    const clearGeoFilter = useSplitViewStore(s => s.clearGeoFilter);
    const setGeoFilter = useSplitViewStore(s => s.setGeoFilter);
    const panelWidth = useUIStore(s => s.panelWidth);
    const setPanelWidth = useUIStore(s => s.setPanelWidth);
    const collapsed = useUIStore(s => s.panelCollapsed);
    const setCollapsed = useUIStore(s => s.setPanelCollapsed);
    const containerRef = useRef<HTMLDivElement>(null);

    // Drag the divider (desktop). Pointer capture keeps the drag alive over the map canvas.
    const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => {
            const right = containerRef.current?.getBoundingClientRect().right ?? window.innerWidth;
            setPanelWidth(right - ev.clientX);
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    };
    const onDividerKey = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowLeft') setPanelWidth(panelWidth + 24);
        if (e.key === 'ArrowRight') setPanelWidth(panelWidth - 24);
    };

    // FlyTo callback for search/zone selection
    const flyTo = useCallback((lng: number, lat: number, zoom: number, zoneId?: string) => {
        // Dispatch custom event that MapController listens to
        window.dispatchEvent(new CustomEvent('map-flyto', {
            detail: { lng, lat, zoom }
        }));

        // Handle Zone Filtering
        if (zoneId) {
            // Set zone and clear specific country/state filters
            setGeoFilter({ zone: zoneId, country: undefined, state: undefined });
        } else if (zoneId === undefined && zoom < 2) {
            // Global Reset (zoom < 2 check matches global view)
            clearGeoFilter();
        }
    }, [setGeoFilter, clearGeoFilter]);

    return (
        <div ref={containerRef} className="relative flex w-full h-full">
            {/* Map Section - Left Side (70%) */}
            <div className="relative flex-1 h-full">
                <MapController />

                {/* Controls - Top Left Overlay on Map */}
                <div className="absolute top-4 left-4 z-30 flex items-center gap-2 pointer-events-auto">
                    {/* Geo Level Indicator */}
                    <div className="bg-black/80 border border-primary/30 px-3 py-1.5 text-xs font-mono flex items-center h-7">
                        <span className="text-primary/70 mr-1">View: </span>
                        <span className="text-primary font-bold uppercase">{geoLevel}</span>
                        {geoFilter.country && (
                            <>
                                <span className="text-primary/65 mx-1">›</span>
                                <span className="text-primary">{geoFilter.country}</span>
                            </>
                        )}
                        {geoFilter.state && (
                            <>
                                <span className="text-primary/65 mx-1">›</span>
                                <span className="text-primary">{geoFilter.state}</span>
                            </>
                        )}
                        {(geoFilter.country || geoFilter.state) && (
                            <button onClick={clearGeoFilter} className="ml-2 text-destructive hover:text-destructive/80">✕</button>
                        )}
                    </div>
                </div>

                {/* Right Side Controls */}
                <div className="absolute top-4 right-4 z-30 flex items-center gap-2 pointer-events-auto">
                    {/* <MarketSearch onSelectMarket={flyTo} /> */}
                    <ZoneFilter onSelectZone={flyTo} />
                    <FilterBar />
                </div>
            </div>

            {/* Collapse / expand toggle */}
            <button
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? 'Show side panel' : 'Hide side panel'}
                aria-expanded={!collapsed}
                className="absolute z-40 top-1/2 -translate-y-1/2 max-md:hidden p-1.5 bg-black/80 border border-primary/40 text-primary/80 hover:text-primary hover:border-primary"
                style={{ right: collapsed ? 8 : panelWidth + 8 }}
            >
                {collapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
            </button>

            {/* Drag handle (desktop) */}
            {!collapsed && (
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize side panel"
                    aria-valuemin={PANEL_MIN}
                    aria-valuemax={PANEL_MAX}
                    aria-valuenow={panelWidth}
                    tabIndex={0}
                    onPointerDown={onDragStart}
                    onKeyDown={onDividerKey}
                    className="max-md:hidden w-1.5 -mx-0.5 z-30 cursor-col-resize bg-primary/10 hover:bg-primary/50 focus-visible:bg-primary/60 transition-colors touch-none"
                />
            )}

            {/* Side panel: right column on desktop, bottom sheet on mobile */}
            <div
                style={{ '--panel-w': `${panelWidth}px` } as React.CSSProperties}
                className={`bg-neutral-950 border-l border-primary/20 overflow-hidden
                    md:relative md:h-full md:shrink-0 ${collapsed ? 'md:hidden' : 'md:w-[var(--panel-w)]'}
                    max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:border-t max-md:border-l-0 max-md:border-primary/40
                    ${collapsed ? 'max-md:h-11' : 'max-md:h-[62%]'} max-md:transition-[height]`}
            >
                <button
                    onClick={() => setCollapsed(!collapsed)}
                    aria-label={collapsed ? 'Show panel' : 'Hide panel'}
                    className="md:hidden w-full h-11 flex items-center justify-center gap-2 text-[11px] uppercase tracking-widest text-primary/80 border-b border-primary/20 bg-black"
                >
                    <span className="w-8 h-1 bg-primary/50 rounded-full" />
                    {collapsed ? 'Show events' : 'Hide'}
                </button>
                <div className="h-full md:h-full max-md:h-[calc(100%-2.75rem)]">
                    {children}
                </div>
            </div>
        </div>
    );
}
