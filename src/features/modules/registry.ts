import { MORE_MODULES } from '@/features/more/modules';

/**
 * The modules the owner can switch off in Settings > Modules. One list, used by the switches, the
 * tab bar, the More list, the Home cards and the route gates, so they cannot disagree.
 *
 * Settings itself is never switchable (it is where the switches are). Home is not a module: it
 * is the tab that holds the File Logged-in card, and it disappears when that is off.
 */
export type ModuleGroup = 'Tabs' | 'Home cards' | 'More';

export type SwitchableModule = {
  /** Stable id stored on the device (a route name, or `files` for the Home card). */
  id: string;
  title: string;
  description: string;
  group: ModuleGroup;
};

const FIXED: SwitchableModule[] = [
  {
    id: 'telecalling',
    title: 'Telecalling',
    description: 'The calling queue. Switching it off clears the call list you imported.',
    group: 'Tabs',
  },
  {
    id: 'files',
    title: 'File Logged-in',
    description: 'The Home card for logging and tracking loan files.',
    group: 'Home cards',
  },
];

export const SETTINGS_ROUTE = 'settings';

export const SWITCHABLE_MODULES: SwitchableModule[] = [
  ...FIXED,
  ...MORE_MODULES.filter((m) => m.route !== SETTINGS_ROUTE).map((m) => ({
    id: m.route,
    title: m.title,
    description: m.description,
    group: 'More' as const,
  })),
];

/**
 * The cached server data that belongs to one module only (TanStack Query key prefixes), dropped
 * when the module is switched off. Shared data (master data, remarks, recipients) is not listed:
 * other modules use it.
 */
export const MODULE_CACHE: Record<string, readonly (readonly string[])[]> = {
  files: [
    ['files', 'list'],
    ['files', 'preview'],
  ],
  users: [['users']],
};

export const MODULE_GROUPS: ModuleGroup[] = ['Tabs', 'Home cards', 'More'];

export const isEnabled = (disabled: readonly string[], id: string) => !disabled.includes(id);

/** Home shows while its File Logged-in card is on. */
export const homeEnabled = (disabled: readonly string[]) => isEnabled(disabled, 'files');

/**
 * Where to send someone who opens a switched-off module (a saved link, for example): the first
 * place still available. More is always available because Settings lives there.
 */
export function firstAvailablePath(disabled: readonly string[]): string {
  if (homeEnabled(disabled)) return '/';
  if (isEnabled(disabled, 'telecalling')) return '/telecalling';
  return '/more';
}
