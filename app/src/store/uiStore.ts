import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const PANEL_MIN = 320;
export const PANEL_MAX = 720;

interface UIState {
    /** Right-hand list panel width in px (desktop) */
    panelWidth: number;
    /** Panel collapsed (desktop) / sheet hidden (mobile) */
    panelCollapsed: boolean;
    paletteOpen: boolean;

    setPanelWidth: (w: number) => void;
    setPanelCollapsed: (c: boolean) => void;
    setPaletteOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
    persist(
        (set) => ({
            panelWidth: 420,
            panelCollapsed: false,
            paletteOpen: false,

            setPanelWidth: (w) => set({ panelWidth: Math.min(PANEL_MAX, Math.max(PANEL_MIN, Math.round(w))) }),
            setPanelCollapsed: (panelCollapsed) => set({ panelCollapsed }),
            setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
        }),
        {
            name: 'ui-storage',
            partialize: (s) => ({ panelWidth: s.panelWidth, panelCollapsed: s.panelCollapsed }),
        }
    )
);
