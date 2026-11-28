import { create } from 'zustand';

import { readLocalPref, writeLocalPref } from '@/lib/localPrefs';

/**
 * Which modules are switched off on this device (Settings > Modules). Only the switched-off ids
 * are stored, so a module added later is on by default. Kept on the device, not on the server:
 * it is a choice about this phone's screens, and the data on the server is never touched.
 */
const KEY = 'modules-off';

function load(): string[] {
  const stored = readLocalPref<unknown>(KEY, []);
  return Array.isArray(stored) ? stored.filter((x): x is string => typeof x === 'string') : [];
}

export type ModulesState = {
  disabled: string[];
  /**
   * Counts how many times each module was switched off in this session. The gate uses it as the
   * screen's `key`, so a module switched off and on again always starts fresh, even when its tab
   * was frozen (inactive tabs do not re-render) and never got to draw the "off" state.
   */
  resets: Record<string, number>;
  setEnabled: (id: string, enabled: boolean) => void;
  enableAll: () => void;
  /** Test helper: replaces the list without touching the device file. */
  setDisabledForTests: (ids: string[]) => void;
};

export const useModulesStore = create<ModulesState>((set, get) => ({
  disabled: load(),
  resets: {},
  setEnabled: (id, enabled) => {
    const without = get().disabled.filter((x) => x !== id);
    const next = enabled ? without : [...without, id];
    writeLocalPref(KEY, next);
    set(
      enabled
        ? { disabled: next }
        : { disabled: next, resets: { ...get().resets, [id]: (get().resets[id] ?? 0) + 1 } },
    );
  },
  enableAll: () => {
    writeLocalPref(KEY, []);
    set({ disabled: [] });
  },
  setDisabledForTests: (ids) => set({ disabled: ids }),
}));
