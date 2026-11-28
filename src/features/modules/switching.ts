import { queryClient } from '@/lib/queryClient';
import { useModulesStore } from '@/state/modulesStore';
import { dialer as defaultDialer, type Dialer } from '@/features/telecalling/dialer';

import { MODULE_CACHE } from './registry';

export type SwitchResult =
  | { ok: true }
  /** DSA is the phone's default calling app: switching Telecalling off could leave calls unanswerable. */
  | { ok: false; reason: 'defaultDialer' | 'dialerUnknown' };

/**
 * The one way to switch a module on or off. Switching on is always allowed. Switching off:
 * - Telecalling is refused while DSA is the default calling app (a screen switch cannot stop the
 *   phone from handing incoming calls to it), or when that cannot be checked;
 * - the module's own cached server data is dropped from memory (the data on the server is never
 *   touched); shared data other modules use stays.
 */
export async function setModuleEnabled(
  id: string,
  enabled: boolean,
  deps: { dialer?: Dialer } = {},
): Promise<SwitchResult> {
  const { setEnabled } = useModulesStore.getState();
  if (enabled) {
    setEnabled(id, true);
    return { ok: true };
  }
  if (id === 'telecalling') {
    const dialer = deps.dialer ?? defaultDialer;
    if (dialer.mode === 'native') {
      try {
        if (await dialer.isDefaultDialer()) return { ok: false, reason: 'defaultDialer' };
      } catch {
        return { ok: false, reason: 'dialerUnknown' };
      }
    }
  }
  setEnabled(id, false);
  for (const key of MODULE_CACHE[id] ?? []) queryClient.removeQueries({ queryKey: [...key] });
  return { ok: true };
}
