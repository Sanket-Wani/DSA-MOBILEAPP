import { create } from 'zustand';

/**
 * UI preferences (audit A7): selected firm only for now. In-memory; persistence is added by the
 * module that needs it (it would use non-sensitive storage, never secure storage).
 */

export type PrefsState = {
  selectedFirmId: number | null;
  setSelectedFirmId: (id: number | null) => void;
  reset: () => void;
};

export const usePrefsStore = create<PrefsState>((set) => ({
  selectedFirmId: null,
  setSelectedFirmId: (selectedFirmId) => set({ selectedFirmId }),
  reset: () => set({ selectedFirmId: null }),
}));
