import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { Fragment, useCallback, type ComponentType, type ReactNode } from 'react';

import { canAccess, roleHome, useRoleStore } from '@/state/roleStore';
import { useModulesStore } from '@/state/modulesStore';

import { firstAvailablePath, homeEnabled, isEnabled } from './registry';

/** Whether a module (or `home`) is on. */
export function useModuleEnabled(id: string): boolean {
  const disabled = useModulesStore((s) => s.disabled);
  return id === 'home' ? homeEnabled(disabled) : isEnabled(disabled, id);
}

/**
 * Keeps a switched-off module's screen from working: nothing is drawn (so nothing loads and no
 * request is made), and when someone lands on it, for example from a saved link, they are sent to
 * `redirectTo` (default: the first place still available). The redirect only happens while the
 * screen is in front: a hidden tab that stays mounted must not pull the user away from Settings
 * at the moment its switch is turned off.
 */
export function ModuleGate({
  id,
  redirectTo,
  children,
}: {
  id: string;
  redirectTo?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  // A module works only while it is switched on AND the signed-in role may see it.
  const role = useRoleStore((s) => s.role);
  const allowed = canAccess(role, id);
  const enabled = useModuleEnabled(id) && allowed;
  const disabled = useModulesStore((s) => s.disabled);
  // A new key after every switch-off, so the module starts fresh when it is switched back on.
  const resets = useModulesStore((s) => (id === 'home' ? 0 : (s.resets[id] ?? 0)));
  const target = !allowed ? roleHome(role) : (redirectTo ?? firstAvailablePath(disabled));

  useFocusEffect(
    useCallback(() => {
      if (!enabled) router.replace(target as Href);
    }, [enabled, router, target]),
  );

  return enabled ? <Fragment key={resets}>{children}</Fragment> : null;
}

/** A route component for `Screen` that only works while module `id` is on. */
export function withModule(id: string, Screen: ComponentType, redirectTo?: string) {
  function GatedRoute() {
    return (
      <ModuleGate id={id} {...(redirectTo ? { redirectTo } : {})}>
        <Screen />
      </ModuleGate>
    );
  }
  GatedRoute.displayName = `Module(${id})`;
  return GatedRoute;
}
