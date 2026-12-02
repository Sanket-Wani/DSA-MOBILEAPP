import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { wipeAll } from '@/lib/wipe';
import { useModulesStore } from '@/state/modulesStore';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockDialer: { mode: string; isDefault: boolean; opened: number } = {
  mode: 'simulated',
  isDefault: false,
  opened: 0,
};

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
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
jest.mock('@/features/telecalling/dialer', () => {
  const actual = jest.requireActual('@/features/telecalling/dialer');
  const dialer = new Proxy(actual.dialer, {
    get: (target, key) => {
      if (key === 'mode') return mockDialer.mode;
      if (key === 'isDefaultDialer') return async () => mockDialer.isDefault;
      if (key === 'openDefaultAppSettings') {
        return async () => {
          mockDialer.opened += 1;
        };
      }
      return target[key];
    },
  });
  return { ...actual, dialer };
});
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-file-system', () => ({
  File: class {},
  Paths: { cache: { uri: 'file:///cache' } },
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const disk = () =>
  (jest.requireMock('@/lib/localPrefs') as { __disk: Record<string, unknown> }).__disk;
const setOff = (ids: string[]) => useModulesStore.getState().setDisabledForTests(ids);
const tab = (name: RegExp) => screen.queryByRole('button', { name });

beforeEach(() => {
  mockBackend = makeBackend();
  mockDialer.mode = 'simulated';
  mockDialer.isDefault = false;
  mockDialer.opened = 0;
  setOff([]);
  for (const k of Object.keys(disk())) delete disk()[k];
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('tab bar', () => {
  it('shows every tab when nothing is switched off', async () => {
    await renderRouter('./src/app');
    for (const name of [/Home/, /Telecalling/, /More/]) expect(tab(name)).toBeTruthy();
  });

  it('hides a switched-off tab', async () => {
    setOff(['telecalling']);
    await renderRouter('./src/app');
    expect(tab(/Telecalling/)).toBeNull();
    expect(tab(/Home/)).toBeTruthy();
  });

  it('removes Home when File Logged-in is switched off', async () => {
    setOff(['files']);
    await renderRouter('./src/app');
    expect(tab(/Home/)).toBeNull();
  });

  it('with Home off, opening the app lands on the first tab still on', async () => {
    setOff(['files']);
    await renderRouter('./src/app');
    await waitFor(() => expect(screen).toHavePathname('/telecalling'));
  });

  it('with everything off only More remains and it opens', async () => {
    setOff(['files', 'telecalling']);
    await renderRouter('./src/app');
    await waitFor(() => expect(screen).toHavePathname('/more'));
    expect(tab(/More/)).toBeTruthy();
    expect(tab(/Home/)).toBeNull();
    expect(tab(/Telecalling/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  });
});

describe('Home', () => {
  it('shows File Logged-in as the only card', async () => {
    await renderRouter('./src/app');
    expect(screen.queryByRole('tab', { name: 'Accounts' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'New File Entry' })).toBeTruthy();
  });
});

describe('More list', () => {
  it('lists every module, with Settings', async () => {
    await renderRouter('./src/app', { initialUrl: '/more' });
    for (const name of ['Users', 'Settings']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });

  it('leaves out switched-off modules and always keeps Settings', async () => {
    setOff(['users']);
    await renderRouter('./src/app', { initialUrl: '/more' });
    expect(screen.queryByRole('button', { name: 'Users' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  });
});

describe('switched-off routes', () => {
  it('redirects a switched-off More module to More', async () => {
    setOff(['users']);
    await renderRouter('./src/app', { initialUrl: '/more/users' });
    await waitFor(() => expect(screen).toHavePathname('/more'));
  });

  it('redirects a switched-off Telecalling tab', async () => {
    setOff(['telecalling']);
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    await waitFor(() => expect(screen).toHavePathname('/'));
  });
});

describe('Settings > Modules', () => {
  const open = async () => {
    await renderRouter('./src/app', { initialUrl: '/more/settings' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Modules' }));
    await screen.findByText(/Switch off the modules you do not need/);
  };
  const sw = (name: string) => screen.getByRole('switch', { name });

  it('keeps Banks as the first tab', async () => {
    await renderRouter('./src/app', { initialUrl: '/more/settings' });
    expect(screen.getByRole('tab', { name: 'Banks' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(await screen.findByText(/One list for the whole app/)).toBeTruthy();
  });

  it('shows one switch per module, all on, and no switch for Settings', async () => {
    await open();
    for (const name of ['Telecalling', 'File Logged-in', 'Users']) {
      expect(sw(name).props.value).toBe(true);
    }
    expect(screen.queryByRole('switch', { name: 'Settings' })).toBeNull();
    expect(screen.getAllByRole('switch')).toHaveLength(3);
    expect(screen.queryByText('Switch all modules on')).toBeNull();
  });

  it('switches a More module off and on, and saves the choice on the phone', async () => {
    await open();
    await fireEvent(sw('Users'), 'valueChange', false);
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual(['users']));
    expect(disk()['modules-off']).toEqual(['users']);
    expect(sw('Users').props.value).toBe(false);
    await fireEvent(sw('Users'), 'valueChange', true);
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual([]));
    expect(disk()['modules-off']).toEqual([]);
  });

  it('removes the module from More straight away', async () => {
    await renderRouter('./src/app', { initialUrl: '/more' });
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.press(await screen.findByRole('tab', { name: 'Modules' }));
    await fireEvent(sw('Users'), 'valueChange', false);
    await waitFor(() => expect(useModulesStore.getState().disabled).toContain('users'));
    await act(() => router.back());
    await waitFor(() => expect(screen).toHavePathname('/more'));
    expect(screen.queryByRole('button', { name: 'Users' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  });

  it('switches a tab off without pulling the user away from Settings', async () => {
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    await fireEvent.press(screen.getByRole('button', { name: /^More/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Settings' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Modules' }));
    await fireEvent(sw('File Logged-in'), 'valueChange', false);
    await waitFor(() => expect(useModulesStore.getState().disabled).toContain('files'));
    await expect(screen).toHavePathname('/more/settings');
    expect(tab(/Home/)).toBeNull();
  });

  it('asks before switching Telecalling off and then does it', async () => {
    await open();
    await fireEvent(sw('Telecalling'), 'valueChange', false);
    const alert = jest.mocked(Alert.alert);
    expect(alert).toHaveBeenCalledWith(
      'Switch off Telecalling',
      expect.stringContaining('clears the call list'),
      expect.any(Array),
    );
    expect(useModulesStore.getState().disabled).toEqual([]);
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Switch off')!.onPress!();
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual(['telecalling']));
  });

  it('drops the Telecalling screen state when it is switched off, so it starts fresh when back on', async () => {
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    // Something typed on the screen (it lives in the screen's own state).
    await fireEvent.changeText(screen.getByPlaceholderText('Search name/phone...'), 'zzzz');
    expect(await screen.findByText('No contacts match your search')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /^More/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Settings' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Modules' }));
    await fireEvent(sw('Telecalling'), 'valueChange', false);
    jest.mocked(Alert.alert).mock.calls[0]![2]!.find((b) => b.text === 'Switch off')!.onPress!();
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual(['telecalling']));
    await fireEvent(sw('Telecalling'), 'valueChange', true);
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual([]));

    await fireEvent.press(screen.getByRole('button', { name: /^Telecalling/ }));
    await expect(screen).toHavePathname('/telecalling');
    expect(await screen.findByText('Calling Queue')).toBeTruthy();
    expect(screen.queryByText('No contacts match your search')).toBeNull();
  });

  it('does nothing when the Telecalling question is cancelled', async () => {
    await open();
    await fireEvent(sw('Telecalling'), 'valueChange', false);
    const cancel = jest.mocked(Alert.alert).mock.calls[0]![2]!.find((b) => b.text === 'Cancel')!;
    expect(cancel.onPress).toBeUndefined();
    expect(useModulesStore.getState().disabled).toEqual([]);
  });

  it('refuses to switch Telecalling off while DSA is the default phone app', async () => {
    mockDialer.mode = 'native';
    mockDialer.isDefault = true;
    await open();
    await fireEvent(sw('Telecalling'), 'valueChange', false);
    const alert = jest.mocked(Alert.alert);
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Switch off')!.onPress!();
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(2));
    expect(alert.mock.calls[1]![0]).toBe('Cannot switch off Telecalling');
    expect(alert.mock.calls[1]![1]).toMatch(/default phone app/);
    expect(useModulesStore.getState().disabled).toEqual([]);
    alert.mock.calls[1]![2]!.find((b) => b.text === 'Open phone settings')!.onPress!();
    await waitFor(() => expect(mockDialer.opened).toBe(1));
  });

  it('switches everything back on with one button', async () => {
    setOff(['files', 'users']);
    await open();
    expect(sw('Users').props.value).toBe(false);
    await fireEvent.press(screen.getByText('Switch all modules on'));
    await waitFor(() => expect(useModulesStore.getState().disabled).toEqual([]));
    expect(screen.queryByText('Switch all modules on')).toBeNull();
    expect(sw('Users').props.value).toBe(true);
  });

  it('never calls the server when a switch changes', async () => {
    await open();
    const before = mockBackend.calls.length;
    await fireEvent(sw('Users'), 'valueChange', false);
    await waitFor(() => expect(useModulesStore.getState().disabled).toContain('users'));
    const writes = mockBackend.calls.slice(before).filter((c) => c.method !== 'GET');
    expect(writes).toHaveLength(0);
  });

  it('keeps the choice after sign-out wipes data (it is a screen preference)', async () => {
    setOff(['users']);
    disk()['modules-off'] = ['users'];
    await wipeAll();
    expect(useModulesStore.getState().disabled).toEqual(['users']);
    expect(disk()['modules-off']).toEqual(['users']);
  });
});
