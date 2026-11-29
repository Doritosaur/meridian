'use client';

import { useRouter } from 'next/navigation';
import { useEventGroup } from '@/hooks';
import { useMarketStore } from '@/store/marketStore';
import { EventDetailView } from './EventDetailView';

/** Deep-linkable event view: /event/[slug]. Waits for the first snapshot before deciding it's missing. */
export function EventDetailRoute({ eventKey }: { eventKey: string }) {
    const router = useRouter();
    const event = useEventGroup(eventKey);
    const loaded = useMarketStore(s => s.marketMap.size > 0);

    if (event) return <EventDetailView event={event} onBack={() => router.push('/')} />;

    return (
        <div className="h-full bg-black p-4 font-mono text-sm text-primary/70">
            {loaded ? (
                <>
                    <p>[404] EVENT_NOT_FOUND</p>
                    <button onClick={() => router.push('/')} className="mt-3 border border-primary/40 px-2 py-1 text-primary hover:bg-primary/10">
                        &lt; BACK
                    </button>
                </>
            ) : (
                <p className="animate-pulse">LOADING_EVENT...</p>
            )}
        </div>
    );
}
