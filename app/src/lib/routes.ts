import type { DisplayMarket } from '@/store/marketStore';

/** Events are grouped by event slug, falling back to the market's condition id. */
export const getEventKey = (m: Pick<DisplayMarket, 'eventSlug' | 'conditionId'>) =>
    m.eventSlug || m.conditionId;

export const eventPath = (key: string) => `/event/${encodeURIComponent(key)}`;
