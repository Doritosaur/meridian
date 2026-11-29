'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, LogIn, LogOut, Radio, Search, Terminal } from "lucide-react";

import { SocketProvider } from '@/lib/socket/SocketProvider';
import { LoginScreen } from './LoginScreen';
import { WhaleFeedPopover } from './WhaleFeedPopover';
import { SplitViewLayout } from './SplitViewLayout';
import { CommandPalette } from './CommandPalette';
import { Button } from './ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "./ui/dialog"
import { useMarketStore } from '../store/marketStore';
import { useAuthStore } from '../store/authStore';
import { useSignalStore } from '../store/signalStore';
import { useUIStore } from '../store/uiStore';

function useNow(intervalMs: number) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(id);
    }, [intervalMs]);
    return now;
}

/** Live status strip: real connection state, monitored zones, freshness and signal rate. */
function StatusBar() {
    const status = useAuthStore(s => s.status);
    const lastUpdate = useMarketStore(s => s.lastUpdate);
    const zoneCount = useMarketStore(s => {
        const keys = new Set<string>();
        s.marketMap.forEach(m => keys.add(m.eventSlug || m.conditionId));
        return keys.size;
    });
    const signals = useSignalStore(s => s.signals);
    const now = useNow(1000);

    const connected = status === 'Connected';
    const perMin = signals.filter(s => now - s.timestamp < 60_000).length;
    const age = lastUpdate ? Math.max(0, Math.floor((now - lastUpdate) / 1000)) : null;

    return (
        <header className="h-12 bg-black border-b-2 border-primary px-4 md:px-6 flex items-center justify-between gap-4 z-10 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-primary font-mono shrink-0">MERIDIAN //</h1>
                <span
                    role="status"
                    className={`flex items-center gap-1.5 text-[11px] font-mono px-1.5 py-0.5 ${connected ? 'bg-primary text-black' : 'bg-destructive text-white'}`}
                >
                    <span className={`w-1.5 h-1.5 rounded-full bg-current ${connected ? 'animate-pulse' : ''}`} />
                    {connected ? 'LIVE' : status === 'Disconnected' ? 'OFFLINE' : status.toUpperCase()}
                </span>
                <dl className="hidden lg:flex items-center gap-5 text-[11px] font-mono text-primary/70">
                    <div className="flex gap-1.5"><dt>ZONES</dt><dd className="text-primary font-bold">{zoneCount}</dd></div>
                    <div className="flex gap-1.5"><dt>SIGNALS/MIN</dt><dd className="text-primary font-bold">{perMin}</dd></div>
                    <div className="flex gap-1.5">
                        <dt>UPDATED</dt>
                        <dd className={`font-bold ${age !== null && age > 30 ? 'text-yellow-400' : 'text-primary'}`}>
                            {age === null ? '--' : `${age}s ago`}
                        </dd>
                    </div>
                </dl>
            </div>

            <div className="flex items-center gap-3">
                <button
                    onClick={() => useUIStore.getState().setPaletteOpen(true)}
                    aria-label="Open command palette (Ctrl+K)"
                    className="flex items-center gap-2 text-[11px] font-mono text-primary/70 border border-primary/30 px-2 py-1 hover:border-primary hover:text-primary"
                >
                    <Search className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Search</span>
                    <kbd className="hidden sm:inline text-[10px] text-primary/65 border border-primary/30 px-1">Ctrl K</kbd>
                </button>
                <WhaleFeedPopover />
            </div>
        </header>
    );
}

function NavLink({ href, label, active, children }: { href: string; label: string; active: boolean; children: ReactNode }) {
    return (
        <Link
            href={href}
            title={label}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={`p-2 rounded-none border transition ${active
                ? 'bg-primary text-black border-primary'
                : 'bg-primary/10 text-primary border-primary/50 hover:bg-primary hover:text-black'}`}
        >
            {children}
        </Link>
    );
}

export function DashboardShell({ children }: { children: ReactNode }) {
    const { isAuthenticated, logout, showLogin, setShowLogin } = useAuthStore();
    const pathname = usePathname();

    return (
        <SocketProvider>
            <div className="h-screen bg-black text-primary font-mono flex max-md:flex-col overflow-hidden selection:bg-primary selection:text-black">
                <CommandPalette />

                {showLogin && !isAuthenticated && (
                    <div className="fixed inset-0 z-50 bg-black">
                        <LoginScreen />
                    </div>
                )}

                {/* Sidebar Navigation (left rail on desktop, top bar on mobile) */}
                <nav aria-label="Primary" className="md:w-16 flex md:flex-col items-center max-md:justify-between max-md:px-3 max-md:h-12 md:py-6 md:border-r-2 max-md:border-b-2 border-primary bg-black z-20 shrink-0">
                    <div className="w-8 h-8 bg-primary flex items-center justify-center md:mb-8 shadow-[0_0_15px_rgba(0,255,159,0.3)]">
                        <Terminal className="w-5 h-5 text-black" />
                    </div>

                    <div className="flex md:flex-col gap-4">
                        <NavLink href="/" label="Events" active={pathname === '/' || pathname.startsWith('/event')}>
                            <Globe className="w-5 h-5" />
                        </NavLink>
                        <NavLink href="/signals" label="Signals" active={pathname.startsWith('/signals')}>
                            <Radio className="w-5 h-5" />
                        </NavLink>
                    </div>

                    <div className="md:mt-auto flex md:flex-col items-center gap-4">
                        {!isAuthenticated && (
                            <button
                                onClick={() => setShowLogin(true)}
                                className="p-2 text-primary/65 hover:text-primary transition"
                                title="Login"
                                aria-label="Login"
                            >
                                <LogIn className="w-5 h-5" />
                            </button>
                        )}
                        {isAuthenticated && <Dialog>
                            <DialogTrigger asChild>
                                <button className="p-2 text-primary/65 hover:text-destructive transition" title="Logout" aria-label="Logout">
                                    <LogOut className="w-5 h-5" />
                                </button>
                            </DialogTrigger>
                            <DialogContent className="bg-black border-2 border-primary text-primary font-mono sm:max-w-[425px]">
                                <DialogHeader>
                                    <DialogTitle className="text-xl font-bold uppercase tracking-widest text-destructive">
                                        [!] TERMINATE_SESSION?
                                    </DialogTitle>
                                    <DialogDescription className="text-primary/70 font-mono">
                                        Are you sure you want to log out? Unsaved local configurations may be lost.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter className="flex gap-2 sm:gap-0 mt-4">
                                    <DialogClose asChild>
                                        <Button variant="outline" className="border-primary text-primary hover:bg-primary hover:text-black font-mono uppercase bg-black rounded-none">
                                            Cancel
                                        </Button>
                                    </DialogClose>
                                    <Button
                                        variant="destructive"
                                        onClick={logout}
                                        className="bg-destructive text-white hover:bg-destructive/90 font-mono uppercase rounded-none border border-destructive"
                                    >
                                        Confirm_Exit
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>}
                    </div>
                </nav>

                <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
                    <StatusBar />
                    <div className="flex-1 bg-black relative min-h-0">
                        <SplitViewLayout>{children}</SplitViewLayout>
                    </div>
                </main>
            </div>
        </SocketProvider>
    );
}
