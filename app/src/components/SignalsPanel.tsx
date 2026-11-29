'use client';

import { SignalFeed } from './SignalFeed';
import { SignalConfigPanel } from './SignalConfigPanel';

/** /signals: the full live signal feed in the main panel, with alert settings. */
export function SignalsPanel() {
    return (
        <div className="h-full flex flex-col bg-black font-mono">
            <div className="flex items-center justify-between px-4 py-2 border-b border-primary/20 text-[11px] text-primary/70">
                <span>Live signals expire after the configured duration.</span>
                <SignalConfigPanel />
            </div>
            <div className="flex-1 min-h-0">
                <SignalFeed />
            </div>
        </div>
    );
}
