import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RecordingsSheet } from '@/features/telecalling/components/RecordingsSheet';
import type { RecordingItem } from '@/features/telecalling/recording';

import { createFakeRecorder } from '../helpers/fakeRecorder';

jest.mock('@/api/telecalling', () => ({ uploadRecording: jest.fn(async () => undefined) }));

const item = (over: Partial<RecordingItem> = {}): RecordingItem => ({
  name: 'dsa_rec_1796184907599_out_Llead-1_N50.ogg',
  startedAtMs: 1796184907599,
  incoming: false,
  joined: false,
  leadId: 'lead-1',
  leadName: 'Pavan Shimpi',
  sizeBytes: 1000,
  durationSec: 125,
  uri: 'file:///recordings/r.ogg',
  uploaded: true,
  ...over,
});

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function open(items: RecordingItem[], status: { inCall?: boolean } = {}) {
  const fake = createFakeRecorder({ status });
  fake.mocks.listRecordings.mockResolvedValue(items);
  const onClose = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RecordingsSheet visible recorder={fake.recorder} onClose={onClose} />
    </SafeAreaProvider>,
  );
  await act(async () => {});
  return { fake, onClose };
}

describe('RecordingsSheet (MOD-REC)', () => {
  it('collects what the recorder holds, then lists the recordings', async () => {
    const { fake } = await open([item()]);
    expect(fake.mocks.collectRecordings).toHaveBeenCalled();
    expect(screen.getByText(/Outgoing · 02:05/)).toBeTruthy();
  });

  it("shows each call under the lead's name exactly as Telecalling had it", async () => {
    await open([
      item(),
      item({ name: 'b.ogg', leadId: 'lead-2', leadName: 'Rahul Sharma' }),
      item({ name: 'c.ogg', leadId: 'lead-3', leadName: 'नेहा जोशी' }),
    ]);
    expect(screen.getByText('Pavan Shimpi')).toBeTruthy();
    expect(screen.getByText('Rahul Sharma')).toBeTruthy();
    expect(screen.getByText('नेहा जोशी')).toBeTruthy();
  });

  it('offers no way to delete a recording', async () => {
    await open([item()]);
    expect(screen.queryByText('Delete')).toBeNull();
    expect(screen.queryByLabelText('Delete')).toBeNull();
  });

  it('does not collect while a call is running, but still lists what is saved', async () => {
    const { fake } = await open([item()], { inCall: true });
    expect(fake.mocks.collectRecordings).not.toHaveBeenCalled();
    expect(screen.getByText('Pavan Shimpi')).toBeTruthy();
  });

  it('says whether the server has each recording', async () => {
    await open([item(), item({ name: 'b.ogg', uploaded: false })]);
    expect(screen.getByText('Saved on the server')).toBeTruthy();
    expect(screen.getByText('Waiting to upload')).toBeTruthy();
  });

  it('says so when a length cannot be read', async () => {
    await open([item({ durationSec: null })]);
    expect(screen.getByText(/Unknown length/)).toBeTruthy();
  });

  it('shows an empty state that speaks of Telecalling calls only', async () => {
    await open([]);
    expect(screen.getByText('No recordings yet')).toBeTruthy();
    expect(screen.getByText(/Calls you place from Telecalling/)).toBeTruthy();
  });

  it('plays and shares by file name, and reports a failure in words', async () => {
    const { fake } = await open([item()]);
    fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    expect(fake.mocks.openRecording).toHaveBeenCalledWith(item().name);
    fake.mocks.shareRecording.mockReturnValue(false);
    fireEvent.press(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText('The recording could not be shared.')).toBeTruthy();
  });
});
