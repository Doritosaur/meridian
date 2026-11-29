import type { Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';
import { useMarketStore, type PriceTick, type Trade } from '@/store/marketStore';
import { useSignalStore, type Signal } from '@/store/signalStore';
import { getMarketCoordinates } from '@/utils/GeoMapper';
import { toNumber } from '@/utils/numbers';
import { mapMarket, type RawMarket, type RawTrade } from './mappers';

interface ServerEvent {
    type: string;
    payload: unknown;
    timestamp?: number;
}

function onMarketSnapshot(payload: { markets?: RawMarket[] }) {
    if (payload.markets) useMarketStore.getState().setSnapshot(payload.markets.map(mapMarket));
}

// Ticks are buffered and applied in one store update every FLUSH_MS, so a burst of
// trades causes one render pass instead of one per trade.
const FLUSH_MS = 250;
const MAX_BUFFER = 5000;
let priceBuffer: PriceTick[] = [];
let tradeBuffer: Trade[] = [];

function flush() {
    if (priceBuffer.length === 0 && tradeBuffer.length === 0) return;
    const prices = priceBuffer;
    const trades = tradeBuffer;
    priceBuffer = [];
    tradeBuffer = [];
    useMarketStore.getState().applyBatch(prices, trades);
}

function onTrade(trade: RawTrade, timestamp = Date.now()) {
    const assetId = trade.asset_id || trade.assetId;
    if (!assetId) return;
    const price = Number.parseFloat(String(trade.price));
    if (!Number.isFinite(price)) return; // drop malformed ticks instead of storing NaN
    if (priceBuffer.length < MAX_BUFFER) priceBuffer.push({ assetId, price, timestamp });
    if (tradeBuffer.length < MAX_BUFFER) {
        tradeBuffer.push({
            id: crypto.randomUUID(),
            price,
            size: toNumber(trade.size),
            side: trade.side,
            timestamp,
            outcome: trade.outcome,
            marketTitle: trade.market_slug || 'Unknown Market',
        });
    }
}

function resolveSignal(signal: Signal): Signal {
    signal.metadata = signal.metadata ?? {};
    // Resolve coordinates if missing (needed for map display)
    if (!signal.coordinates && (signal.metadata.marketTitle || signal.region)) {
        const coords = getMarketCoordinates(signal.metadata.marketTitle || signal.region);
        if (coords) {
            signal.coordinates = { lat: coords.lat, lng: coords.lng };
            if (!signal.region) signal.region = coords.country;
        }
    }
    return signal;
}

function onSignal(signal: Signal) {
    useSignalStore.getState().addSignal(resolveSignal(signal));
}

function onSignalsResponse(data: { signals?: Signal[] }) {
    if (data.signals?.length) useSignalStore.getState().mergeSignals(data.signals.map(resolveSignal));
}

/** Wires all server events to the stores. Returns a cleanup function. */
export function registerHandlers(socket: Socket): () => void {
    const auth = useAuthStore.getState;

    const handlers: Record<string, (...args: never[]) => void> = {
        connect: () => {
            auth().setStatus('Connected');
            socket.emit('get_market_snapshot');
            // Pins are per-user; the server reads the user from the token
            if (auth().user) socket.emit('get_pins');
            // Backfill signals from the window the UI would still show, so reloads/reconnects aren't empty
            socket.emit('get_signals', { windowMs: useSignalStore.getState().signalDuration });
        },
        disconnect: () => auth().setStatus('Disconnected'),
        connect_error: ((error: Error) => {
            console.error('Socket connection error:', error.message);
            // A rejected token is dropped; the socket then reconnects as a guest
            if (error.message.includes('Invalid token')) auth().logout();
            else auth().setStatus('Disconnected');
        }) as never,
        pins_response: ((data: { pins?: string[] }) => {
            if (data.pins) useMarketStore.getState().setPinnedIds(data.pins);
        }) as never,
        pin_toggled: ((data: { conditionId: string; isPinned: boolean }) =>
            useMarketStore.getState().syncPin(data.conditionId, data.isPinned)) as never,
        market_snapshot: onMarketSnapshot as never,
        signal: onSignal as never,
        signals_response: onSignalsResponse as never,
        event: ((data: ServerEvent) => {
            if (data.type === 'MARKET_SNAPSHOT') onMarketSnapshot(data.payload as { markets?: RawMarket[] });
            else if (data.type === 'trade_update' || data.type === 'TRADE') onTrade(data.payload as RawTrade, data.timestamp);
        }) as never,
    };

    for (const [name, fn] of Object.entries(handlers)) socket.on(name, fn as never);
    const flushTimer = setInterval(flush, FLUSH_MS);
    return () => {
        clearInterval(flushTimer);
        flush();
        for (const [name, fn] of Object.entries(handlers)) socket.off(name, fn as never);
    };
}
