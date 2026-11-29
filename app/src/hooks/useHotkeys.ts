import { useEffect, useRef } from 'react';

type Handlers = Record<string, () => void>;

const isTyping = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    if (!el) return false;
    return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
};

/**
 * Single-key shortcuts (e.g. { j: fn, '/': fn }). Ignored while typing in a field,
 * while a modifier is held, or when a dialog is open.
 */
export function useHotkeys(handlers: Handlers, enabled = true) {
    const ref = useRef(handlers);
    useEffect(() => { ref.current = handlers; });

    useEffect(() => {
        if (!enabled) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (isTyping(e.target)) return;
            if (document.querySelector('[role="dialog"]')) return;
            const fn = ref.current[e.key];
            if (fn) {
                e.preventDefault();
                fn();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [enabled]);
}
