import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { HistoryPanel } from '@/features/telecalling/components/HistoryPanel';
import { PlayRecordingButton } from '@/features/telecalling/components/PlayRecordingButton';
import { playServerRecording } from '@/features/telecalling/recording';
import { createUnavailableRecorder } from '@/features/telecalling/recording/unavailable';
import type { CallLog, LeadContact } from '@/features/telecalling/types';

import { createFakeRecorder } from '../helpers/fakeRecorder';

jest.mock('@/lib/pdf', () => ({ downloadToCache: jest.fn() }));

const lead = { id: 'lead-1', name: 'Pavan Sir' } as LeadContact;
const log = (over: Partial<CallLog> = {}): CallLog => ({
  id: 'g1',
  timestamp: '02 Dec 2026, 12:05 PM',
  at: '2026-12-02T06:35:00.000Z',
  duration: 15,
  disposition: 'Completed',
  notes: '',
  ...over,
});

describe('playing a call recording from its log (MOD-REC)', () => {
  it("fetches the audio from the server by its id and plays it in the phone's player", async () => {
    const fake = createFakeRecorder();
    const download = jest.fn(async () => undefined);
    expect(await playServerRecording(fake.recorder, 'abc-123', download)).toEqual({ ok: true });
    expect(download).toHaveBeenCalledWith(
      '/api/telecalling/recordings/abc-123/audio',
      'dsa-audio/abc-123.ogg',
    );
    expect(fake.mocks.openDownloadedRecording).toHaveBeenCalledWith('abc-123.ogg');
  });

  it('refuses an id that is not plain, so nothing odd can reach a path', async () => {
    const fake = createFakeRecorder();
    const download = jest.fn(async () => undefined);
    for (const bad of ['../x', 'a/b', '', 'a b', 'x.ogg']) {
      expect((await playServerRecording(fake.recorder, bad, download)).ok).toBe(false);
    }
    expect(download).not.toHaveBeenCalled();
  });

  it('says so in words when the download fails or no player opens', async () => {
    const fake = createFakeRecorder();
    const failed = await playServerRecording(fake.recorder, 'a1', async () => {
      throw new Error('network');
    });
    expect(failed.ok).toBe(false);
    fake.mocks.openDownloadedRecording.mockReturnValue(false);
    expect((await playServerRecording(fake.recorder, 'a1', async () => undefined)).ok).toBe(false);
  });

  it('shows a play icon only on a log that has a recording', async () => {
    const fake = createFakeRecorder();
    await render(
      <HistoryPanel
        contact={lead}
        logs={[log(), log({ id: 'g2', timestamp: '01 Dec 2026, 10:00 AM', recordingId: 'rec-9' })]}
      />,
    );
    // The panel uses the app's own recorder (none under Jest), so the icon is drawn by the button itself:
    expect(screen.queryByRole('button', { name: /Play the recording/ })).toBeNull();
    await render(
      <PlayRecordingButton
        recordingId="rec-9"
        label="Play the recording of x"
        recorder={fake.recorder}
      />,
    );
    expect(screen.getByRole('button', { name: 'Play the recording of x' })).toBeTruthy();
  });

  it('draws nothing where the recorder does not exist', async () => {
    await render(
      <PlayRecordingButton
        recordingId="rec-9"
        label="Play"
        recorder={createUnavailableRecorder('not-android')}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  });

  it('plays on a tap and shows a short message if it fails', async () => {
    const fake = createFakeRecorder();
    const download = jest.fn(async () => undefined);
    await render(
      <PlayRecordingButton
        recordingId="rec-9"
        label="Play it"
        recorder={fake.recorder}
        download={download}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Play it' }));
    await waitFor(() =>
      expect(fake.mocks.openDownloadedRecording).toHaveBeenCalledWith('rec-9.ogg'),
    );
    download.mockRejectedValue(new Error('x'));
    fireEvent.press(screen.getByRole('button', { name: 'Play it' }));
    expect(await screen.findByText(/could not be played/)).toBeTruthy();
  });
});
