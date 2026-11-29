'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Pin, PinOff, ExternalLink, ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/utils/mapHelpers';
import { formatSlug } from '@/utils/formatters';
import { closingIn, formatDelta, sessionDelta } from '@/utils/marketStats';
import { usePinToggle, useHotkeys, type EventGroup } from '@/hooks';
import { useMarketStore } from '@/store/marketStore';
import { useSignalStore } from '@/store/signalStore';
import { PriceCell } from './PriceCell';
import { SignalItem } from './SignalFeed';

interface EventDetailViewProps {
    event: EventGroup;
    onBack: () => void;
}

type Tab = 'markets' | 'trades' | 'signals';

function timeAgo(ts: number) {
    const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return `${s}s`;
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    return `${Math.floor(s / 3600)}h`;
}

/**
 * Event page: tabs for markets, live trade tape and signals.
 * Rendered at /event/[slug].
 */
export function EventDetailView({ event, onBack }: EventDetailViewProps) {
    const { toggle, isPinned, pinAll, unpinAll, pinnedIds } = usePinToggle();
    const [tab, setTab] = useState<Tab>('markets');

    const markets = event.markets;
    const eventSlug = formatSlug(event.primaryMarket.eventSlug || event.primaryMarket.slug);
    const isEventPinned = markets.some(m => pinnedIds.has(m.conditionId));
    const closing = closingIn(event.primaryMarket.endDate);

    const handlePinAll = () => pinAll(markets.map(m => m.conditionId));
    const handleUnpinAll = () => unpinAll(markets.map(m => m.conditionId));

    // Trade tape and signals scoped to this event
    const recentTrades = useMarketStore(s => s.recentTrades);
    const titleMap = useMarketStore(s => s.titleMap);
    const signals = useSignalStore(s => s.signals);
    const marketIds = useMemo(() => new Set(markets.map(m => m.conditionId)), [markets]);
    const trades = useMemo(
        () => recentTrades.filter(t => {
            const id = titleMap.get(t.marketTitle);
            return id !== undefined && marketIds.has(id);
        }).slice(0, 100),
        [recentTrades, titleMap, marketIds],
    );
    const eventSignals = useMemo(
        () => signals.filter(s => s.conditionId && marketIds.has(s.conditionId)),
        [signals, marketIds],
    );

    useHotkeys({
        Escape: onBack,
        p: () => (isEventPinned ? handleUnpinAll() : handlePinAll()),
    });

    const tabs: { id: Tab; label: string; count?: number }[] = [
        { id: 'markets', label: 'Markets', count: markets.length },
        { id: 'trades', label: 'Trades', count: trades.length },
        { id: 'signals', label: 'Signals', count: eventSignals.length },
    ];

    return (
        <div className="h-full flex flex-col bg-black font-mono animate-in slide-in-from-right duration-300">
            {/* Header with Back Button */}
            <div className="p-4 border-b border-primary/30 bg-primary/10 shrink-0">
                <div className="flex items-center justify-between mb-3">
                    <button
                        onClick={onBack}
                        aria-label="Back to events (Esc)"
                        className="flex items-center gap-2 text-primary/70 hover:text-primary transition-colors group"
                    >
                        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                        <span className="text-sm font-bold uppercase tracking-wider">Back</span>
                    </button>
                    <button
                        onClick={isEventPinned ? handleUnpinAll : handlePinAll}
                        className={`flex items-center gap-1 text-[11px] border px-2 py-1 transition-colors ${isEventPinned
                            ? 'border-destructive text-destructive hover:bg-destructive/20'
                            : 'border-primary text-primary hover:bg-primary/20'
                            }`}
                    >
                        {isEventPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                        {isEventPinned ? 'UNPIN EVENT' : 'PIN EVENT'}
                    </button>
                </div>

                <h2 className="text-lg font-bold text-primary leading-tight line-clamp-2">{eventSlug}</h2>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <Badge variant="outline" className="text-[11px] border-primary/50 text-primary/70">
                        {markets.length} MARKET{markets.length > 1 ? 'S' : ''}
                    </Badge>
                    <Badge variant="outline" className="text-[11px] border-primary/50 text-primary">
                        {formatMoney(event.totalVolume)} VOL
                    </Badge>
                    <Badge variant="outline" className="text-[11px] border-primary/50 text-primary">
                        {formatMoney(event.totalLiquidity)} LIQ
                    </Badge>
                    <Badge
                        variant="outline"
                        className={`text-[11px] ${closing.soon ? 'border-yellow-400/60 text-yellow-400' : 'border-primary/50 text-primary/70'}`}
                    >
                        {closing.ended ? 'ENDED' : `ENDS ${closing.label}`}
                    </Badge>
                    {event.primaryMarket.tags?.slice(0, 3).map((tag: string) => (
                        <Badge key={tag} variant="outline" className="text-[11px] border-primary/30 text-primary/65">
                            {tag}
                        </Badge>
                    ))}
                </div>

                <a
                    href={`https://polymarket.com/event/${event.primaryMarket.eventSlug || event.primaryMarket.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex items-center gap-2 text-[11px] text-primary/70 hover:text-primary transition-colors"
                >
                    <ExternalLink className="w-3 h-3" />
                    View on Polymarket
                </a>
            </div>

            {/* Tabs */}
            <div role="tablist" className="flex border-b border-primary/20 shrink-0">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        role="tab"
                        aria-selected={tab === t.id}
                        onClick={() => setTab(t.id)}
                        className={`flex-1 py-2 text-[11px] uppercase tracking-wider transition-colors ${tab === t.id
                            ? 'text-black bg-primary font-bold'
                            : 'text-primary/70 hover:bg-primary/10'
                            }`}
                    >
                        {t.label}{t.count ? ` (${t.count})` : ''}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-black">
                {tab === 'markets' && (
                    <div className="p-2 space-y-1">
                        {markets.map((market) => {
                            const marketIsPinned = isPinned(market.conditionId);
                            const delta = sessionDelta(market.history, market.yesPrice);

                            return (
                                <div
                                    key={market.conditionId}
                                    className={`px-3 py-3 border transition-all ${marketIsPinned
                                        ? 'border-primary/50 bg-primary/5'
                                        : 'border-primary/20 bg-black hover:border-primary/40'
                                        }`}
                                >
                                    <div className="flex items-start gap-3 w-full text-left">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={market.image}
                                            alt=""
                                            className="w-8 h-8 rounded-sm bg-neutral-800 object-cover shrink-0 mt-0.5"
                                            onError={(e) => { e.currentTarget.style.display = 'none' }}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <span className="text-[12px] text-primary/90 leading-tight block">
                                                {formatSlug(market.slug)}
                                            </span>
                                            <div className="text-[11px] text-primary/60 mt-1">
                                                {market.question.length > 80 ? market.question.slice(0, 80) + '...' : market.question}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between mt-3 pl-11">
                                        <div className="flex items-center gap-2 text-[12px] font-bold">
                                            <span className="text-primary">YES <PriceCell price={market.yesPrice} /></span>
                                            <span className="text-primary/65">|</span>
                                            <span className="text-destructive">NO <PriceCell price={market.noPrice} /></span>
                                            <span className={`text-[11px] font-normal ${delta === null ? 'text-primary/65' : delta >= 0 ? 'text-[#00ff7d]' : 'text-destructive'}`}>
                                                {formatDelta(delta)}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => toggle(market.conditionId)}
                                                aria-label={marketIsPinned ? 'Unpin market' : 'Pin market'}
                                                className={`p-1.5 border transition-colors ${marketIsPinned
                                                    ? 'border-primary text-primary'
                                                    : 'border-primary/30 text-primary/65 hover:border-primary hover:text-primary'
                                                    }`}
                                            >
                                                {marketIsPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                                            </button>
                                            <a
                                                href={`https://polymarket.com/event/${market.eventSlug || market.slug}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label="Open on Polymarket"
                                                className="p-1.5 border border-primary/30 text-primary/65 hover:border-primary hover:text-primary transition-colors"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 mt-2 pl-11 text-[11px] text-primary/65">
                                        <span>Vol: <span className="text-primary/80">{formatMoney(market.volume || 0)}</span></span>
                                        <span>Liq: <span className="text-primary/80">{formatMoney(market.liquidity || 0)}</span></span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {tab === 'trades' && (
                    trades.length === 0 ? (
                        <p className="p-6 text-center text-xs text-primary/65">&gt; WAITING_FOR_TRADES...</p>
                    ) : (
                        <table className="w-full text-[11px]">
                            <thead className="sticky top-0 bg-black text-primary/65 uppercase">
                                <tr>
                                    <th className="text-left font-normal px-3 py-2">Age</th>
                                    <th className="text-left font-normal py-2">Side</th>
                                    <th className="text-left font-normal py-2">Out</th>
                                    <th className="text-right font-normal py-2">Price</th>
                                    <th className="text-right font-normal px-3 py-2">Size</th>
                                </tr>
                            </thead>
                            <tbody>
                                {trades.map(t => (
                                    <tr key={t.id} className="border-t border-primary/10">
                                        <td className="px-3 py-1.5 text-primary/65">{timeAgo(t.timestamp)}</td>
                                        <td className={`py-1.5 font-bold ${t.side === 'BUY' ? 'text-[#00ff7d]' : 'text-destructive'}`}>{t.side}</td>
                                        <td className="py-1.5 text-primary/80">{t.outcome}</td>
                                        <td className="py-1.5 text-right text-primary">{(t.price * 100).toFixed(1)}¢</td>
                                        <td className="px-3 py-1.5 text-right text-primary">{formatMoney(t.size)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )
                )}

                {tab === 'signals' && (
                    eventSignals.length === 0 ? (
                        <div className="p-6 text-center text-xs text-primary/65 space-y-2">
                            <p>&gt; NO_ACTIVE_SIGNALS</p>
                            <Link href="/signals" className="underline hover:text-primary">View all signals</Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-primary/10">
                            {eventSignals.map(s => <SignalItem key={s.id} signal={s} isNew={false} />)}
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
