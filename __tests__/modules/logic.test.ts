import {
  MODULE_CACHE,
  SETTINGS_ROUTE,
  SWITCHABLE_MODULES,
  firstAvailablePath,
  homeEnabled,
  isEnabled,
} from '@/features/modules/registry';
import { setModuleEnabled } from '@/features/modules/switching';
import { MORE_MODULES } from '@/features/more/modules';
import type { Dialer } from '@/features/telecalling/dialer';
import { queryClient } from '@/lib/queryClient';

jest.mock('@/lib/localPrefs', () => {
  const disk: Record<string, unknown> = {};
  return {
    __disk: disk,
    readLocalPref: (k: string, fallback: unknown) => (k in disk ? disk[k] : fallback),
    writeLocalPref: (k: string, v: unknown) => {
      disk[k] = v;
    },
  };
});
const mockDisk = (jest.requireMock('@/lib/localPrefs') as { __disk: Record<string, unknown> })
  .__disk;

// The store reads the device file when it is first imported, so it is loaded after the disk is set.
const freshStore = (stored: unknown) => {
  for (const k of Object.keys(mockDisk)) delete mockDisk[k];
  if (stored !== undefined) mockDisk['modules-off'] = stored;
  let store!: typeof import('@/state/modulesStore').useModulesStore;
  jest.isolateModules(() => {
    store = require('@/state/modulesStore').useModulesStore;
  });
  return store;
};

describe('registry', () => {
  it('lists the tabs, the Home cards and every More module except Settings', () => {
    expect(SWITCHABLE_MODULES.map((m) => m.id)).toEqual(['telecalling', 'files', 'users']);
    expect(SWITCHABLE_MODULES.map((m) => m.id)).not.toContain(SETTINGS_ROUTE);
    expect(SWITCHABLE_MODULES.filter((m) => m.group === 'More')).toHaveLength(
      MORE_MODULES.length - 1,
    );
  });

  it('every id is unique and has a title and description', () => {
    const ids = SWITCHABLE_MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of SWITCHABLE_MODULES) {
      expect(m.title).toBeTruthy();
      expect(m.description).toBeTruthy();
    }
  });

  it('knows what is on', () => {
    expect(isEnabled([], 'users')).toBe(true);
    expect(isEnabled(['users'], 'users')).toBe(false);
    expect(homeEnabled([])).toBe(true);
    expect(homeEnabled(['files'])).toBe(false);
  });

  it('sends a switched-off module somewhere still on, ending at More', () => {
    expect(firstAvailablePath([])).toBe('/');
    expect(firstAvailablePath(['files'])).toBe('/telecalling');
    expect(firstAvailablePath(['files', 'telecalling'])).toBe('/more');
  });

  it('caches only keys of switchable modules', () => {
    const ids = SWITCHABLE_MODULES.map((m) => m.id);
    for (const id of Object.keys(MODULE_CACHE)) expect(ids).toContain(id);
  });
});

describe('modules store', () => {
  it('starts with everything on when nothing is stored', () => {
    expect(freshStore(undefined).getState().disabled).toEqual([]);
  });

  it('keeps only the switched-off ids and writes them to the device', () => {
    const store = freshStore(undefined);
    store.getState().setEnabled('users', false);
    store.getState().setEnabled('files', false);
    expect(store.getState().disabled).toEqual(['users', 'files']);
    expect(mockDisk['modules-off']).toEqual(['users', 'files']);
    store.getState().setEnabled('users', true);
    expect(mockDisk['modules-off']).toEqual(['files']);
  });

  it('does not store a module twice', () => {
    const store = freshStore(undefined);
    store.getState().setEnabled('users', false);
    store.getState().setEnabled('users', false);
    expect(store.getState().disabled).toEqual(['users']);
  });

  it('switches everything back on', () => {
    const store = freshStore(['users', 'files']);
    store.getState().enableAll();
    expect(store.getState().disabled).toEqual([]);
    expect(mockDisk['modules-off']).toEqual([]);
  });

  it('reads the saved choice before the first screen', () => {
    expect(freshStore(['files', 'users']).getState().disabled).toEqual(['files', 'users']);
  });

  it('treats an unreadable or wrong saved value as everything on', () => {
    expect(freshStore('garbage').getState().disabled).toEqual([]);
    expect(freshStore({ a: 1 }).getState().disabled).toEqual([]);
    expect(freshStore(['users', 5, null]).getState().disabled).toEqual(['users']);
  });
});

describe('setModuleEnabled', () => {
  const { useModulesStore } = jest.requireActual(
    '@/state/modulesStore',
  ) as typeof import('@/state/modulesStore');
  const dialerOf = (over: Partial<Dialer>): Dialer =>
    ({
      mode: 'native',
      isDefaultDialer: async () => false,
      openDefaultAppSettings: async () => undefined,
      ...over,
    }) as Dialer;

  beforeEach(() => {
    useModulesStore.getState().setDisabledForTests([]);
    queryClient.clear();
  });

  it('switches a module on and off', async () => {
    expect(await setModuleEnabled('users', false)).toEqual({ ok: true });
    expect(useModulesStore.getState().disabled).toEqual(['users']);
    expect(await setModuleEnabled('users', true)).toEqual({ ok: true });
    expect(useModulesStore.getState().disabled).toEqual([]);
  });

  it('drops the module cache when it goes off and keeps other modules and shared data', async () => {
    queryClient.setQueryData(['users', 1], { a: 1 });
    queryClient.setQueryData(['files', 'master'], { shared: true });
    queryClient.setQueryData(['files', 'list', {}], { rows: 1 });
    await setModuleEnabled('users', false);
    expect(queryClient.getQueryData(['users', 1])).toBeUndefined();
    expect(queryClient.getQueryData(['files', 'list', {}])).toEqual({ rows: 1 });
    await setModuleEnabled('files', false);
    expect(queryClient.getQueryData(['files', 'list', {}])).toBeUndefined();
    expect(queryClient.getQueryData(['files', 'master'])).toEqual({ shared: true });
  });

  it('keeps the cache when a module is switched on', async () => {
    queryClient.setQueryData(['users', 1], { a: 1 });
    await setModuleEnabled('users', true);
    expect(queryClient.getQueryData(['users', 1])).toEqual({ a: 1 });
  });

  it('refuses to switch Telecalling off while DSA is the default calling app', async () => {
    const result = await setModuleEnabled('telecalling', false, {
      dialer: dialerOf({ isDefaultDialer: async () => true }),
    });
    expect(result).toEqual({ ok: false, reason: 'defaultDialer' });
    expect(useModulesStore.getState().disabled).toEqual([]);
  });

  it('refuses when the default calling app cannot be checked', async () => {
    const result = await setModuleEnabled('telecalling', false, {
      dialer: dialerOf({
        isDefaultDialer: async () => {
          throw new Error('no');
        },
      }),
    });
    expect(result).toEqual({ ok: false, reason: 'dialerUnknown' });
    expect(useModulesStore.getState().disabled).toEqual([]);
  });

  it('switches Telecalling off when DSA is not the default calling app, or there is no real dialer', async () => {
    expect(await setModuleEnabled('telecalling', false, { dialer: dialerOf({}) })).toEqual({
      ok: true,
    });
    useModulesStore.getState().setDisabledForTests([]);
    expect(
      await setModuleEnabled('telecalling', false, {
        dialer: dialerOf({ mode: 'simulated', isDefaultDialer: async () => true }),
      }),
    ).toEqual({ ok: true });
  });

  it('always lets Telecalling be switched on', async () => {
    useModulesStore.getState().setDisabledForTests(['telecalling']);
    expect(
      await setModuleEnabled('telecalling', true, {
        dialer: dialerOf({ isDefaultDialer: async () => true }),
      }),
    ).toEqual({ ok: true });
    expect(useModulesStore.getState().disabled).toEqual([]);
  });
});

describe('modules store resets', () => {
  it('counts each switch-off per module so the screen starts fresh when it comes back', () => {
    const store = freshStore(undefined);
    expect(store.getState().resets).toEqual({});
    store.getState().setEnabled('users', false);
    store.getState().setEnabled('users', true);
    store.getState().setEnabled('users', false);
    store.getState().setEnabled('files', false);
    expect(store.getState().resets).toEqual({ users: 2, files: 1 });
    store.getState().setEnabled('files', true);
    expect(store.getState().resets).toEqual({ users: 2, files: 1 });
  });
});
