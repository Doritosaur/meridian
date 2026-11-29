import type { DisplayMarket } from '@/store/marketStore';
import { toNumber } from '@/utils/numbers';

export interface RawMarket {
    condition_id: string;
    description?: string;
    question?: string;
    slug: string;
    event_slug?: string;
    image: string;
    end_date: string;
    yes_asset_id: string;
    no_asset_id: string;
    yes_price?: number;
    no_price?: number;
    tags?: string[];
    volume?: number;
    liquidity?: number;
}

export interface RawTrade {
    asset_id?: string;
    assetId?: string;
    price: string | number;
    size?: string | number;
    side: 'BUY' | 'SELL';
    outcome: string;
    market_slug?: string;
}

export const mapMarket = (m: RawMarket): DisplayMarket => ({
    conditionId: m.condition_id,
    question: m.description || m.question || 'Unknown Market',
    slug: m.slug ?? '',
    eventSlug: m.event_slug,
    image: m.image,
    endDate: m.end_date,
    yesAssetId: m.yes_asset_id,
    noAssetId: m.no_asset_id,
    yesPrice: toNumber(m.yes_price, 0.5) || 0.5,
    noPrice: toNumber(m.no_price, 0.5) || 0.5,
    history: [],
    tags: m.tags || [],
    volume: toNumber(m.volume),
    liquidity: toNumber(m.liquidity),
});
