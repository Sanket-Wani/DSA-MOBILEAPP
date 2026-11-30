import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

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

describe('navigation shell (tabs: Home · Telecalling · More)', () => {
  it('opens on Home inside the tab shell with exactly three tabs', async () => {
    await renderRouter('./src/app');
    await expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: /Home/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Telecalling/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /More/ })).toBeTruthy();
    // Files and Invoices were removed (owner decisions); they are not in the bar.
    for (const removed of [/Files/, /Invoices/]) {
      expect(screen.queryByRole('button', { name: removed })).toBeNull();
    }
  });

  it('switches between the two tabs', async () => {
    await renderRouter('./src/app');
    await fireEvent.press(screen.getByRole('button', { name: /Telecalling/ }));
    await expect(screen).toHavePathname('/telecalling');
    expect(screen.getByText('Calling Queue')).toBeTruthy();
    expect(screen.getByText('Rahul Sharma')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /Home/ }));
    await expect(screen).toHavePathname('/');
  });

  it('opens Users and Settings from More', async () => {
    await renderRouter('./src/app', { initialUrl: '/more' });
    await fireEvent.press(screen.getByRole('button', { name: 'Users' }));
    await expect(screen).toHavePathname('/more/users');
    expect(screen.getByText('Manage team members and access activation')).toBeTruthy();
  });

  it('opens Settings from More', async () => {
    await renderRouter('./src/app', { initialUrl: '/more' });
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    await expect(screen.getByText(/One list for the whole app/)).toBeTruthy();
  });

  it('opens the Telecalling tab directly from a link', async () => {
    await renderRouter('./src/app', { initialUrl: '/telecalling' });
    await expect(screen).toHavePathname('/telecalling');
    expect(screen.getByText('Calling Queue')).toBeTruthy();
  });

  it('shows the environment label in a non-production build', async () => {
    await renderRouter('./src/app');
    expect(screen.getByLabelText('Environment development')).toBeTruthy();
  });

  it('has an auth route group with a placeholder sign-in screen', async () => {
    await renderRouter('./src/app', { initialUrl: '/login' });
    await expect(screen).toHavePathname('/login');
    expect(screen.getAllByText('Sign in').length).toBeGreaterThan(0);
  });

  // Regression: Expo Go opens the project with a path-less URL. Without `unstable_settings.anchor`
  // the router fell back to the first route in sort order, `(auth)`, and showed the Sign in
  // placeholder instead of Home.
  it.each([
    ['/', '/'],
    ['an empty URL', ''],
    ["Expo Go's path-less URL", 'exp://172.16.16.107:8081'],
    ["Expo Go's URL with a trailing slash", 'exp://172.16.16.107:8081/'],
  ])('opens on Home (not Sign in) when started from %s', async (_label, initialUrl) => {
    await renderRouter('./src/app', { initialUrl });
    await expect(screen).toHavePathname('/');
    expect(screen.queryByText('Sign in')).toBeNull();
    expect(screen.getByRole('button', { name: /Telecalling/ })).toBeTruthy();
  });

  it.each([
    '/gallery',
    '/files',
    '/invoices',
    '/more/gst',
    '/more/tds',
    '/more/pnl',
    '/more/compliance',
    '/more/banking',
  ])('no longer has the removed screen %s', async (url) => {
    await renderRouter('./src/app', { initialUrl: url });
    expect(screen.getByText('Page not found')).toBeTruthy();
  });

  it('shows the not-found screen for unknown routes', async () => {
    await renderRouter('./src/app', { initialUrl: '/does-not-exist' });
    expect(screen.getByText('Page not found')).toBeTruthy();
  });
});
