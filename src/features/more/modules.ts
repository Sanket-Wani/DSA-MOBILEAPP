import { Settings, Users } from 'lucide-react-native';
import type { ComponentType } from 'react';

/**
 * The modules listed on the More tab (the web sidebar's items that do not have their own tab).
 * One place: a new module adds its entry here and its route under `src/app/(tabs)/more/`.
 */
export type MoreModule = {
  /** Route segment under /more. */
  route: string;
  title: string;
  description: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
};

export const MORE_MODULES: MoreModule[] = [
  {
    route: 'users',
    title: 'Users',
    description: 'Team logins: create, activate, deactivate and delete.',
    Icon: Users,
  },
  {
    route: 'settings',
    title: 'Settings',
    description: 'Bank accounts, and which modules are switched on.',
    Icon: Settings,
  },
];
