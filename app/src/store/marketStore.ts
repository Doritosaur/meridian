import { create } from 'zustand';

export interface MarketHistory {
    time: number;
    price: number;
}

export interface Trade {
    id: string;
    price: number;
    size: number;
    side: 'BUY' | 'SELL';
    timestamp: number;
    marketTitle: string;
    outcome: string;
    image?: string;
}

export interface PriceTick {
    assetId: string;
    price: number;
    timestamp: number;
}

export const HISTORY_LIMIT = 240;

export interface DisplayMarket {
    conditionId: string;
    question: string;
    slug: string;
    eventSlug?: string;
    image: string;
    endDate: string;

    yesAssetId: string;
    noAssetId: string;
    yesPrice: number;
    noPrice: number;

    // Visual fidelity stats
    lastTradeTime?: number; // Timestamp of last trade for glow effect
    isNew?: boolean; // True if market was just added

    history: MarketHistory[];
    tags?: string[]; // Category tags from Polymarket API
    volume: number;
    liquidity: number;
}

interface MarketState {
    marketMap: Map<string, DisplayMarket>;
    recentTrades: Trade[];
    pinnedIds: Set<string>;
    pinnedTrades: Trade[];
    tradeThreshold: number; // User's min trade size filter (default 1000)
    minVolume: number; // Min market volume to show on map (default 10000)

    // Tag Filter State
    selectedTags: Set<string>;
    toggleTag: (tag: string) => void;
    clearTags: () => void;



    // Animation state: tracks price changes for pulsing effect
    recentlyUpdated: Map<string, { timestamp: number; direction: 'up' | 'down' }>;

    setSnapshot: (markets: DisplayMarket[]) => void;
    /** Applies a buffered batch of ticks/trades in a single state update (one Map copy, not one per tick). */
    applyBatch: (prices: PriceTick[], trades: Trade[]) => void;
    togglePin: (conditionId: string) => void;
    setPinnedIds: (conditionIds: string[]) => void;
    syncPin: (conditionId: string, isPinned: boolean) => void;
    // Actions
    setMinVolume: (volume: number) => void;
    setTradeThreshold: (threshold: number) => void;
    clearStaleUpdates: () => void;

    assetIdMap: Map<string, string>; // assetId -> conditionId
    titleMap: Map<string, string>; // slug / question / eventSlug -> conditionId (for trade matching)
    lastUpdate: number; // ms timestamp of the last applied batch or snapshot
    isInitialized: boolean;
    structureVersion: number;
}

export const useMarketStore = create<MarketState>((set) => ({
    marketMap: new Map(),
    recentTrades: [],
    pinnedIds: new Set<string>(),
    pinnedTrades: [],
    tradeThreshold: 1000,
    minVolume: 0, // Default 0 (show all)

    // Tag Filter State
    selectedTags: new Set<string>(),
    recentlyUpdated: new Map(),

    assetIdMap: new Map<string, string>(),
    titleMap: new Map<string, string>(),
    lastUpdate: 0,
    isInitialized: false,
    structureVersion: 0,

    setSnapshot: (markets) => set((state) => {
        const newMap = new Map(state.marketMap);
        const newAssetIdMap = new Map(state.assetIdMap);
        const newTitleMap = new Map(state.titleMap);
        const now = Date.now();
        const firstLoad = !state.isInitialized;

        markets.forEach(m => {
            // Check if new
            const existing = newMap.get(m.conditionId);

            // Preserve lastTradeTime
            let lastTradeTime = existing ? existing.lastTradeTime : undefined;

            // If it's a new market AND it's not the first load, trigger glow
            if (!existing && !firstLoad) {
                lastTradeTime = now;
            }

            newMap.set(m.conditionId, {
                ...m,
                lastTradeTime,
                isNew: false
            });
            if (m.yesAssetId) newAssetIdMap.set(m.yesAssetId, m.conditionId);
            if (m.noAssetId) newAssetIdMap.set(m.noAssetId, m.conditionId);
            newTitleMap.set(m.slug, m.conditionId);
            newTitleMap.set(m.question, m.conditionId);
            if (m.eventSlug) newTitleMap.set(m.eventSlug, m.conditionId);
        });

        return {
            marketMap: newMap,
            assetIdMap: newAssetIdMap,
            titleMap: newTitleMap,
            lastUpdate: now,
            isInitialized: true,
            structureVersion: state.structureVersion + 1
        };
    }),

    applyBatch: (prices, trades) => set((state) => {
        if (prices.length === 0 && trades.length === 0) return {};

        const newMap = new Map(state.marketMap);
        const now = Date.now();
        let recentlyUpdated = state.recentlyUpdated;
        let touched = false;

        for (const { assetId, price, timestamp } of prices) {
            const conditionId = state.assetIdMap.get(assetId);
            if (!conditionId) continue;
            const market = newMap.get(conditionId);
            if (!market) continue;

            const isYes = market.yesAssetId === assetId;
            const isNo = market.noAssetId === assetId;
            if (!isYes && !isNo) continue;
            const prev = isYes ? market.yesPrice : market.noPrice;
            if (prev === price) continue;

            const next: DisplayMarket = isYes
                ? {
                    ...market,
                    yesPrice: price,
                    lastTradeTime: timestamp,
                    history: [...market.history, { time: timestamp, price }].slice(-HISTORY_LIMIT),
                }
                : { ...market, noPrice: price, lastTradeTime: timestamp };
            newMap.set(conditionId, next);

            if (recentlyUpdated === state.recentlyUpdated) recentlyUpdated = new Map(state.recentlyUpdated);
            recentlyUpdated.set(conditionId, { timestamp: now, direction: price > prev ? 'up' : 'down' });
            touched = true;
        }

        let recentTrades = state.recentTrades;
        let pinnedTrades = state.pinnedTrades;
        if (trades.length > 0) {
            // Newest first
            const newestFirst = [...trades].reverse();
            const enriched: Trade[] = [];
            for (const trade of newestFirst) {
                const conditionId = state.titleMap.get(trade.marketTitle);
                const market = conditionId ? newMap.get(conditionId) : undefined;
                if (market) {
                    newMap.set(market.conditionId, { ...market, lastTradeTime: now });
                    touched = true;
                    if (state.pinnedIds.has(market.conditionId)) {
                        pinnedTrades = [trade, ...pinnedTrades].slice(0, 1000);
                    }
                }
                enriched.push(trade);
            }
            recentTrades = [...enriched, ...state.recentTrades].slice(0, 1000);
        }

        return {
            marketMap: touched ? newMap : state.marketMap,
            recentlyUpdated,
            recentTrades,
            pinnedTrades,
            lastUpdate: now,
        };
    }),

    togglePin: (conditionId) => set((state) => {
        const newPinned = new Set(state.pinnedIds);
        if (newPinned.has(conditionId)) {
            newPinned.delete(conditionId);
        } else {
            newPinned.add(conditionId);
        }
        return { pinnedIds: newPinned };
    }),

    setPinnedIds: (conditionIds: string[]) => set(() => ({
        pinnedIds: new Set(conditionIds)
    })),

    syncPin: (conditionId: string, isPinned: boolean) => set((state) => {
        const newPinned = new Set(state.pinnedIds);
        if (isPinned) {
            newPinned.add(conditionId);
        } else {
            newPinned.delete(conditionId);
        }
        return { pinnedIds: newPinned };
    }),

    setTradeThreshold: (threshold: number) => set({ tradeThreshold: threshold }),
    setMinVolume: (volume: number) => set({ minVolume: volume }),

    toggleTag: (tag: string) => set((state) => {
        const newTags = new Set(state.selectedTags);
        if (newTags.has(tag)) {
            newTags.delete(tag);
        } else {
            newTags.add(tag);
        }
        return { selectedTags: newTags };
    }),

    clearTags: () => set({ selectedTags: new Set() }),

    clearStaleUpdates: () => set((state) => {
        const now = Date.now();

        // 1. Clean Price Updates
        const newUpdates = new Map(state.recentlyUpdated);
        for (const [id, { timestamp }] of newUpdates) {
            if (now - timestamp > 2000) newUpdates.delete(id);
        }

        return {
            recentlyUpdated: newUpdates
        };
    }),

}));
