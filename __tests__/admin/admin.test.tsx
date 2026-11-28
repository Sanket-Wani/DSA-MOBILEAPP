import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { matchingSuggestions } from '@/design/compact';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import {
  BANK_NAMES,
  bodyOf,
  formOf,
  identityChanged,
  inUse,
  typeLabel,
  usedByText,
} from '@/features/settings/logic';
import { UsersScreen } from '@/features/users/UsersScreen';
import { createErrors, normaliseEmail } from '@/features/users/logic';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderUi(ui: ReactElement, setup?: (be: FakeBackend) => void) {
  mockBackend = makeBackend();
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const bank = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  account_name: `Bank ${id} - Current A/C`,
  bank_name: 'HDFC Bank',
  account_number: `5020001234567${id}`,
  ifsc_code: 'HDFC0000240',
  banking_account_id: id + 100,
  branch: 'Pune',
  account_type: 'CA',
  account_holder_name: 'Vinayak Associates',
  transactions: 0,
  usage: { credits: 0, ledger: 0, commissions: 0 },
  ...over,
});

describe('settings logic', () => {
  const b = bank(1) as never;
  it('lists the banks the importer knows first', () => {
    expect(BANK_NAMES.slice(0, 4)).toEqual([
      'Axis Bank',
      'Bank of Baroda',
      'HDFC Bank',
      'ICICI Bank',
    ]);
    expect(BANK_NAMES).toContain('Yes Bank');
  });
  it('words what still uses a bank', () => {
    const used = bank(1, {
      transactions: 1,
      usage: { credits: 2, ledger: 1, commissions: 3 },
    }) as never;
    expect(inUse(used)).toBe(true);
    expect(inUse(b)).toBe(false);
    expect(usedByText(used)).toBe(
      '1 bank transaction, 2 payments in Amount Credited, 1 Accounts entry, 3 sub-commission records',
    );
  });
  it('labels the account type and cleans the IFSC for saving', () => {
    expect(typeLabel('Saving')).toBe('Savings');
    expect(typeLabel('CA')).toBe('Current');
    expect(typeLabel(null)).toBe('');
    expect(bodyOf({ ...formOf(b), ifsc_code: ' hdfc0000240 ' }).ifsc_code).toBe('HDFC0000240');
  });
  it('warns only when the account number or IFSC of a bank with transactions changes', () => {
    const used = bank(1, { transactions: 5 }) as never;
    expect(identityChanged(used, formOf(used))).toBe(false);
    expect(identityChanged(used, { ...formOf(used), account_number: '999999' })).toBe(true);
    expect(identityChanged(b, { ...formOf(b), account_number: '999999' })).toBe(false);
    expect(identityChanged(null, formOf(b))).toBe(false);
  });
  it('suggests names that contain the typed text', () => {
    expect(matchingSuggestions(['HDFC Bank', 'ICICI Bank'], 'hd')).toEqual(['HDFC Bank']);
    expect(matchingSuggestions(['HDFC Bank'], 'hdfc bank')).toEqual([]);
    expect(matchingSuggestions(['A', 'B'], '')).toEqual(['A', 'B']);
  });
});

describe('Settings > Banks', () => {
  it('shows the web heading and the banks', async () => {
    await renderUi(<SettingsScreen />, (be) => {
      be.admin.banks = [bank(1), bank(2, { account_type: 'Saving', branch: null })];
    });
    expect(await screen.findByText('Bank 1 - Current A/C')).toBeTruthy();
    expect(screen.getAllByText('Banks')).toHaveLength(2); // the tab and the heading, as in the web
    expect(screen.getByText(/One list for the whole app/)).toBeTruthy();
    expect(screen.getByText('Current')).toBeTruthy();
    expect(screen.getByText('Savings')).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('shows the empty message', async () => {
    await renderUi(<SettingsScreen />);
    expect(
      await screen.findByText('No banks yet. Click "Add Bank" to add the first one.'),
    ).toBeTruthy();
  });

  it('adds a bank and shows the web notice', async () => {
    await renderUi(<SettingsScreen />);
    await screen.findByText('No banks yet. Click "Add Bank" to add the first one.');
    await fireEvent.press(screen.getAllByLabelText('Add Bank')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Bank name *'), 'Axis Bank');
    await fireEvent.changeText(screen.getByLabelText('Branch *'), 'Baner');
    await fireEvent.changeText(screen.getByLabelText('Account holder *'), 'Mavin Credits');
    await fireEvent.changeText(screen.getByLabelText('Account number *'), '918020011122');
    await fireEvent.changeText(screen.getByLabelText('IFSC code *'), 'utib0000001');
    await fireEvent.press(screen.getAllByLabelText('Add Bank').at(-1)!);
    expect(
      await screen.findByText('Bank added. It now appears in Banking and in Amount Credited.'),
    ).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/settings/banks')[0]?.body).toEqual({
      account_name: '',
      bank_name: 'Axis Bank',
      branch: 'Baner',
      account_type: 'CA',
      ifsc_code: 'UTIB0000001',
      account_number: '918020011122',
      account_holder_name: 'Mavin Credits',
    });
    expect(await screen.findByText('Axis Bank - Current A/C')).toBeTruthy();
  });

  it('shows the server message when the bank is refused', async () => {
    await renderUi(<SettingsScreen />);
    await screen.findByText('No banks yet. Click "Add Bank" to add the first one.');
    await fireEvent.press(screen.getAllByLabelText('Add Bank')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Bank name *'), 'Axis Bank');
    await fireEvent.changeText(screen.getByLabelText('IFSC code *'), 'BAD');
    await fireEvent.press(screen.getAllByLabelText('Add Bank').at(-1)!);
    expect(
      await screen.findByText(
        'Invalid IFSC code. It must be 11 characters, for example HDFC0000240.',
      ),
    ).toBeTruthy();
  });

  it('suggests bank names and holders while typing', async () => {
    await renderUi(<SettingsScreen />, (be) => {
      be.banking.holders = [{ id: 1, name: 'Mavin Credits' }];
    });
    await screen.findByText('No banks yet. Click "Add Bank" to add the first one.');
    await fireEvent.press(screen.getAllByLabelText('Add Bank')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Bank name *'), 'icic');
    await fireEvent.press(await screen.findByLabelText('Use ICICI Bank'));
    expect(screen.getByDisplayValue('ICICI Bank')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Account holder *'), 'mav');
    await fireEvent.press(await screen.findByLabelText('Use Mavin Credits'));
    expect(screen.getByDisplayValue('Mavin Credits')).toBeTruthy();
  });

  it('edits a bank, warning when the identity of one with transactions changes', async () => {
    await renderUi(<SettingsScreen />, (be) => (be.admin.banks = [bank(1, { transactions: 4 })]));
    await fireEvent.press(await screen.findByLabelText('Edit Bank 1 - Current A/C'));
    expect(screen.getByText('Edit Bank')).toBeTruthy();
    expect(screen.queryByText(/They are kept, but statements/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Account number *'), '111111111');
    expect(await screen.findByText(/This bank has 4 imported transactions/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save Changes'));
    expect(await screen.findByText('Bank updated everywhere it is used.')).toBeTruthy();
    expect(mockBackend.callsTo('PUT', '/api/settings/banks/1')[0]?.body).toMatchObject({
      account_number: '111111111',
    });
  });

  it('disables Delete for a bank in use and says why', async () => {
    await renderUi(<SettingsScreen />, (be) => {
      be.admin.banks = [
        bank(1, { transactions: 2, usage: { credits: 1, ledger: 0, commissions: 0 } }),
      ];
    });
    const del = await screen.findByLabelText('Delete Bank 1 - Current A/C');
    expect(del.props.accessibilityState.disabled).toBe(true);
    expect(
      screen.getByText(
        /cannot be deleted: used by 2 bank transactions, 1 payment in Amount Credited/,
      ),
    ).toBeTruthy();
  });

  it('asks before deleting an unused bank', async () => {
    await renderUi(<SettingsScreen />, (be) => (be.admin.banks = [bank(1)]));
    await fireEvent.press(await screen.findByLabelText('Delete Bank 1 - Current A/C'));
    expect(
      await screen.findByText(/It disappears from Banking and from the Amount Credited/),
    ).toBeTruthy();
    expect(mockBackend.callsTo('DELETE', '/api/settings/banks/1')).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete Bank' }));
    expect(await screen.findByText('Bank deleted.')).toBeTruthy();
    await waitFor(() => expect(mockBackend.admin.banks).toHaveLength(0));
  });

  it('shows the server message when the delete is refused', async () => {
    await renderUi(<SettingsScreen />, (be) => {
      be.admin.banks = [bank(1)];
      be.failNext.set('DELETE /api/settings/banks/1', {
        status: 409,
        body: { error: 'This bank cannot be deleted because it is still used by 3 payments.' },
      });
    });
    await fireEvent.press(await screen.findByLabelText('Delete Bank 1 - Current A/C'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete Bank' }));
    expect(
      await screen.findByText(
        'This bank cannot be deleted because it is still used by 3 payments.',
      ),
    ).toBeTruthy();
  });

  it('shows a generic message with retry on a server error', async () => {
    await renderUi(<SettingsScreen />, (be) =>
      be.failNext.set('GET /api/settings/banks', { status: 500, body: { error: 'SQLITE' } }),
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

const user = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  email: `user${id}@vinayakassociates.in`,
  full_name: `User ${id}`,
  role: 'Team',
  is_active: 1,
  created_at: '2026-04-10T00:00:00.000Z',
  ...over,
});

describe('users logic', () => {
  it('puts every login on the company domain', () => {
    expect(normaliseEmail(' Priya ')).toBe('priya@vinayakassociates.in');
    expect(normaliseEmail('priya@vinayakassociates.in')).toBe('priya@vinayakassociates.in');
    expect(normaliseEmail('Priya@gmail.com')).toBe('priya@vinayakassociates.in');
    expect(normaliseEmail('  ')).toBe('');
  });
  it('checks the required fields', () => {
    expect(createErrors({ full_name: ' ', email: '', role: 'Team' })).toEqual({
      full_name: 'Full name is required',
      email: 'Email address is required',
    });
    expect(createErrors({ full_name: 'A', email: 'a', role: 'Team' })).toEqual({});
  });
});

describe('Users', () => {
  it('shows the web heading, rows, role and status', async () => {
    await renderUi(<UsersScreen />, (be) => {
      be.admin.users = [
        user(1, { role: 'Superadmin', full_name: 'Admin One' }),
        user(2, { is_active: 0 }),
      ];
    });
    expect(await screen.findByText('Admin One')).toBeTruthy();
    expect(screen.getByText('Manage team members and access activation')).toBeTruthy();
    expect(screen.getByText('Superadmin')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
    expect(screen.getByLabelText('Deactivate Admin One')).toBeTruthy();
    expect(screen.getByLabelText('Activate User 2')).toBeTruthy();
  });

  it('shows the empty message', async () => {
    await renderUi(<UsersScreen />);
    expect(
      await screen.findByText('No users found. Click "Create Team Login" to add your first user.'),
    ).toBeTruthy();
  });

  it('asks for the required fields', async () => {
    await renderUi(<UsersScreen />);
    await screen.findByText('No users found. Click "Create Team Login" to add your first user.');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login')[0]!);
    await fireEvent.press(screen.getAllByLabelText('Create Team Login').at(-1)!);
    expect(await screen.findByText('Full name is required')).toBeTruthy();
    expect(screen.getByText('Email address is required')).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/users')).toHaveLength(0);
  });

  it('creates a team login with the company email', async () => {
    await renderUi(<UsersScreen />);
    await screen.findByText('No users found. Click "Create Team Login" to add your first user.');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Full Name *'), 'Priya Nair');
    await fireEvent.changeText(screen.getByLabelText('Email Address *'), 'Priya');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login').at(-1)!);
    expect(await screen.findByText('Team login created successfully for Priya Nair.')).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/users')[0]?.body).toEqual({
      full_name: 'Priya Nair',
      email: 'priya@vinayakassociates.in',
      role: 'Team',
    });
    expect(await screen.findByText('Priya Nair')).toBeTruthy();
  });

  it('creates a superadmin when chosen', async () => {
    await renderUi(<UsersScreen />);
    await screen.findByText('No users found. Click "Create Team Login" to add your first user.');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Full Name *'), 'Boss');
    await fireEvent.changeText(screen.getByLabelText('Email Address *'), 'boss');
    await fireEvent.press(screen.getByLabelText('Role Permission *'));
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'SUPERADMIN (Full Management & Approvals)' }),
    );
    await fireEvent.press(screen.getAllByLabelText('Create Team Login').at(-1)!);
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/users')[0]?.body).toMatchObject({
        role: 'Superadmin',
      }),
    );
  });

  it('shows the server message for an existing email', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1)]));
    await screen.findByText('User 1');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Full Name *'), 'Again');
    await fireEvent.changeText(screen.getByLabelText('Email Address *'), 'user1');
    await fireEvent.press(screen.getAllByLabelText('Create Team Login').at(-1)!);
    expect(
      await screen.findByText('User with email "user1@vinayakassociates.in" already exists'),
    ).toBeTruthy();
  });

  it('confirms before deactivating, with the web warning', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1)]));
    await fireEvent.press(await screen.findByLabelText('Deactivate User 1'));
    expect(await screen.findByText('Confirm Deactivation')).toBeTruthy();
    expect(screen.getByText(/prevent them from signing in/)).toBeTruthy();
    expect(mockBackend.callsTo('PUT', '/api/users/1/status')).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Deactivate User' }));
    expect(await screen.findByText('User User 1 is now Deactivated.')).toBeTruthy();
    expect(mockBackend.callsTo('PUT', '/api/users/1/status')[0]?.body).toEqual({ is_active: 0 });
    expect(await screen.findByLabelText('Activate User 1')).toBeTruthy();
  });

  it('activates a deactivated user', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1, { is_active: 0 })]));
    await fireEvent.press(await screen.findByLabelText('Activate User 1'));
    expect(await screen.findByText('Confirm Activation')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Activate User' }));
    expect(await screen.findByText('User User 1 is now Active.')).toBeTruthy();
  });

  it('shows the server message when the only Superadmin is deactivated', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1, { role: 'Superadmin' })]));
    await fireEvent.press(await screen.findByLabelText('Deactivate User 1'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Deactivate User' }));
    expect(
      await screen.findByText('Cannot deactivate the primary Superadmin account'),
    ).toBeTruthy();
  });

  it('confirms before deleting with the permanent warning', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1), user(2)]));
    await fireEvent.press(await screen.findByLabelText('Delete User 1'));
    expect(await screen.findByText(/permanently delete user/)).toBeTruthy();
    expect(screen.getByText(/This action is permanent and cannot be undone/)).toBeTruthy();
    expect(mockBackend.callsTo('DELETE', '/api/users/1')).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete User' }));
    expect(await screen.findByText('User User 1 deleted successfully.')).toBeTruthy();
    await waitFor(() => expect(mockBackend.admin.users).toHaveLength(1));
  });

  it('shows the server message when the only Superadmin is deleted', async () => {
    await renderUi(<UsersScreen />, (be) => (be.admin.users = [user(1, { role: 'Superadmin' })]));
    await fireEvent.press(await screen.findByLabelText('Delete User 1'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete User' }));
    expect(await screen.findByText('Cannot delete the primary Superadmin account')).toBeTruthy();
  });

  it('shows a generic message with retry on a server error', async () => {
    await renderUi(<UsersScreen />, (be) =>
      be.failNext.set('GET /api/users', { status: 500, body: { error: 'SQLITE' } }),
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
  });
});
