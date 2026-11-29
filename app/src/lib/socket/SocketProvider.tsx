'use client';

import { useEffect, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '@/config';
import { useAuthStore } from '@/store/authStore';
import { useSignalStore } from '@/store/signalStore';
import { registerHandlers } from './handlers';

/**
 * Owns the single socket.io connection. Login is optional: the connection is always
 * opened, sends the JWT when present, and reconnects whenever the token changes.
 */
export function SocketProvider({ children }: { children: ReactNode }) {
    const token = useAuthStore(s => s.token);
    const setSocket = useAuthStore(s => s.setSocket);

    useEffect(() => {
        const socket = io(SOCKET_URL, { auth: token ? { token } : {} });
        const unregister = registerHandlers(socket);
        setSocket(socket);
        return () => {
            unregister();
            socket.close();
            setSocket(null);
        };
    }, [token, setSocket]);

    // Signal garbage collection
    useEffect(() => {
        const id = setInterval(() => useSignalStore.getState().clearOldSignals(), 5000);
        return () => clearInterval(id);
    }, []);

    return <>{children}</>;
}
