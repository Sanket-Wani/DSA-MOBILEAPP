import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { useRoleStore } from '@/state/roleStore';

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

const signedOut = () => useRoleStore.setState({ role: null });
const box = (name: string) => screen.getByRole('button', { name });

describe('login', () => {
  beforeEach(signedOut);

  it('comes first: opening the app shows two boxes and no id or password', async () => {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.getByText('Sign in')).toBeTruthy();
    expect(box('Sign in as Telecaller')).toBeTruthy();
    expect(box('Sign in as Management team')).toBeTruthy();
    expect(screen.queryByPlaceholderText(/password|id/i)).toBeNull();
  });

  it('sends a deep link to the login screen too', async () => {
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    await waitFor(() => expect(screen).toHavePathname('/login'));
  });

  it('Management team opens File Logged-in and nothing else', async () => {
    await renderRouter('./src/app');
    await fireEvent.press(box('Sign in as Management team'));
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(useRoleStore.getState().role).toBe('management');
    expect(screen.getByText('Welcome Sanket,')).toBeTruthy();
    // No tab bar, and no way to the Telecalling module.
    expect(screen.queryByRole('button', { name: /Telecalling/ })).toBeNull();
    expect(screen.queryByText('Calling Queue')).toBeNull();
    await act(async () => {
      useRoleStore.setState({ role: 'management' });
    });
  });

  it('Management team is sent back from Telecalling and from More', async () => {
    useRoleStore.setState({ role: 'management' });
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.queryByText('Calling Queue')).toBeNull();

    await renderRouter('./src/app', { initialUrl: '/more' });
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('Telecaller opens Telecalling and nothing else', async () => {
    await renderRouter('./src/app');
    await fireEvent.press(box('Sign in as Telecaller'));
    await waitFor(() => expect(screen).toHavePathname('/telecalling'));
    expect(useRoleStore.getState().role).toBe('telecaller');
    expect(screen.getByText('Calling Queue')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New File Entry' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Home/ })).toBeNull();
  });

  it('Telecaller is sent back from File Logged-in and from More', async () => {
    useRoleStore.setState({ role: 'telecaller' });
    await renderRouter('./src/app', { initialUrl: '/' });
    await waitFor(() => expect(screen).toHavePathname('/telecalling'));
    expect(screen.getByText('Calling Queue')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New File Entry' })).toBeNull();

    await renderRouter('./src/app', { initialUrl: '/more/settings' });
    await waitFor(() => expect(screen).toHavePathname('/telecalling'));
  });

  it('Log out returns to the login screen', async () => {
    useRoleStore.setState({ role: 'management' });
    await renderRouter('./src/app');
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(useRoleStore.getState().role).toBeNull();
  });
});
