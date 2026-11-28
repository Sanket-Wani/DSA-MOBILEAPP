import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FILES_PAGE_SIZE } from '@/api/files';
import { FileLoggedInScreen } from '@/features/fileLoggedIn/FileLoggedInScreen';
import {
  SAMPLE_FILES,
  isSampleSave,
  samplesEnabled,
  withSampleFiles,
  withSampleMaster,
} from '@/features/fileLoggedIn/sampleData';
import { newFormState } from '@/features/fileLoggedIn/formState';

import {
  BANKS,
  FIRMS,
  PRODUCTS,
  SALES,
  makeBackend,
  makeFile,
  type FakeBackend,
} from '../helpers/fakeBackend';

let mockBackend: FakeBackend;

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderScreen(files = [] as ReturnType<typeof makeFile>[]) {
  mockBackend = makeBackend(files);
  mockBackend.master.salesMembers = [];
  mockBackend.master.banks = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <FileLoggedInScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  // Records show only their summary until tapped; open them so Edit is reachable.
  await waitFor(() =>
    expect(screen.queryAllByRole('button', { name: /^Show details of/ }).length).toBeGreaterThan(0),
  );
  for (const b of screen.queryAllByRole('button', { name: /^Show details of/ })) {
    await fireEvent.press(b);
  }
}
const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);

describe('sample entries (development build, empty backend)', () => {
  it('is enabled in the development environment', () => {
    expect(samplesEnabled()).toBe(true);
  });

  it('shows labelled sample records when the backend has no files', async () => {
    await renderScreen();
    expect(await screen.findByText(/Sample data: the backend has no files yet/)).toBeOnTheScreen();
    for (const f of SAMPLE_FILES) {
      expect(screen.getByText(f.company_name)).toBeOnTheScreen();
    }
    expect(screen.queryByText('No file records found')).toBeNull();
  });

  it('opens a sample for editing without calling the server, and refuses to save or delete it', async () => {
    await renderScreen();
    await screen.findByText('Sample Traders Pvt Ltd');
    await press('Edit file SAMPLE0001');
    expect(await screen.findByRole('button', { name: 'Update' })).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/files/SAMPLE')).toHaveLength(0);

    await press('Update');
    expect(await screen.findByText(/This is sample data and cannot be saved/)).toBeOnTheScreen();
    await press('Delete File');
    await press('Delete');
    expect(screen.getByText(/This is sample data and cannot be saved/)).toBeOnTheScreen();
    expect(mockBackend.calls.filter((c) => c.method !== 'GET')).toHaveLength(0);
  });

  it('offers sample banks and sales members in the pickers, and refuses to create with them', async () => {
    await renderScreen();
    await screen.findByText('Sample Traders Pvt Ltd');
    await press('New File Entry');
    await press('Bank');
    expect(screen.getByRole('radio', { name: 'HDFC Bank (sample)' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'HDFC Bank (sample)' }));

    await fireEvent.changeText(screen.getByLabelText('Company name'), 'Acme');
    await fireEvent.changeText(screen.getByLabelText('Client name'), 'Raj');
    await fireEvent.changeText(screen.getByLabelText('Code'), 'K1');
    await fireEvent.changeText(screen.getByLabelText('Bank member'), 'Mgr');
    await press('Save');
    expect(await screen.findByText(/This is sample data and cannot be saved/)).toBeOnTheScreen();
    expect(mockBackend.callsTo('POST', '/api/files')).toHaveLength(0);
  });

  it('never mixes samples with real files', async () => {
    await renderScreen([makeFile(1)]);
    expect(await screen.findByText('Demo Company 1')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(screen.queryByText('Sample Traders Pvt Ltd')).toBeNull();
  });
});

describe('sample helpers', () => {
  const empty = { files: [], total: 0, totalPages: 1 };
  const params = { page: 1, search: '', firmId: 'All', bankId: 'All' };

  it('uses samples only for an unfiltered empty list', () => {
    expect(withSampleFiles(empty, params).isSample).toBe(true);
    expect(withSampleFiles(empty, { ...params, search: 'x' }).isSample).toBe(false);
    expect(withSampleFiles(empty, { ...params, firmId: '2' }).isSample).toBe(false);
    expect(withSampleFiles(empty, { ...params, page: 2 }).files).toHaveLength(0);
    expect(withSampleFiles({ ...empty, total: 1 }, params).isSample).toBe(false);
    expect(SAMPLE_FILES.length).toBeLessThanOrEqual(FILES_PAGE_SIZE);
  });

  it('fills only the empty master lists', () => {
    const real = { products: PRODUCTS, salesMembers: SALES, banks: BANKS, firms: FIRMS };
    expect(withSampleMaster(real)).toEqual(real);
    const filled = withSampleMaster({ ...real, banks: [] });
    expect(filled.banks.length).toBeGreaterThan(0);
    expect(filled.salesMembers).toEqual(SALES);
  });

  it('flags sample ids when saving', () => {
    const f = newFormState({ products: PRODUCTS, salesMembers: SALES, banks: BANKS, firms: FIRMS });
    expect(isSampleSave(f)).toBe(false);
    expect(isSampleSave(f, 'SAMPLE-0001')).toBe(true);
    expect(isSampleSave({ ...f, salesMemberId: '-1' })).toBe(true);
  });
});
