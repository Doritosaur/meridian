'use client';

import dynamic from 'next/dynamic';

// Client-only: the app depends on localStorage (persisted auth), WebGL and a web worker.
const DashboardShell = dynamic(() => import('./DashboardShell').then(m => m.DashboardShell), {
    ssr: false,
    loading: () => <div className="h-screen bg-black" />,
});

export function DashboardLoader({ children }: { children: React.ReactNode }) {
    return <DashboardShell>{children}</DashboardShell>;
}
