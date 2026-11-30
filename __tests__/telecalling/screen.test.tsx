import * as fs from 'fs';
import * as path from 'path';

import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { simulatedDialer } from '@/features/telecalling/dialer/simulated';
import { TelecallingScreen } from '@/features/telecalling/TelecallingScreen';
import { SAMPLE_SHARE_ERROR } from '@/features/telecalling/useTelecalling';
import { LEADS_PICKER_MIME_TYPES, UPLOAD_MESSAGES } from '@/features/telecalling/leadsFile';

jest.mock('expo-file-system', () => {
  class FakeFile {
    static pickFileAsync = jest.fn();
    static instances: FakeFile[] = [];
    uri: string;
    written = '';
    create = jest.fn();
    write = jest.fn(async (content: string) => {
      this.written = content;
    });
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
      FakeFile.instances.push(this);
    }
  }
  return { File: FakeFile, Paths: { cache: { uri: 'file:///cache' } } };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const pick = File.pickFileAsync as unknown as jest.Mock;
const sharing = Sharing as jest.Mocked<typeof Sharing>;
const FakeFile = File as unknown as { instances: { uri: string; written: string }[] };

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TelecallingScreen dialer={simulatedDialer} />
    </SafeAreaProvider>,
  );
}

function pickedFile(name: string, content: string, size = content.length) {
  return {
    canceled: false,
    result: {
      name,
      size,
      text: async () => content,
      arrayBuffer: async () => new TextEncoder().encode(content).buffer,
    },
  };
}

const callButton = (name: string) => screen.getByRole('button', { name: `Call ${name}` });
const selectRow = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}, `) });
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => {
  jest.useFakeTimers();
  pick.mockReset();
  sharing.isAvailableAsync.mockReset().mockResolvedValue(true);
  sharing.shareAsync.mockReset().mockResolvedValue(undefined);
  FakeFile.instances.length = 0;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Calling Queue panel', () => {
  it('shows the title, count, caption, actions, search, tabs and the seed leads', async () => {
    await renderScreen();
    expect(screen.getByText('Calling Queue')).toBeOnTheScreen();
    expect(screen.getByLabelText('8 leads')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Upload Leads' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sample' })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Search name/phone...')).toBeOnTheScreen();
    for (const tab of ['All', 'Pending', 'Done']) {
      expect(screen.getByRole('tab', { name: tab })).toBeOnTheScreen();
    }
    expect(screen.queryByText(/Masked|Call Action/)).toBeNull();
    for (const lead of [
      'Rahul Sharma',
      'Priya Deshmukh',
      'Amit Kulkarni',
      'Neha Joshi',
      'Vikram Patil',
      'Ananya Verma',
      'Suresh Bhosale',
      'Pooja Mehta',
    ]) {
      expect(screen.getByText(lead)).toBeOnTheScreen();
    }
    expect(screen.getByText('Called • 02:22')).toBeOnTheScreen();
    expect(screen.getByText('Called • 01:25')).toBeOnTheScreen();
    expect(screen.queryByText(/\*{4}/)).toBeNull(); // no phone number, masked or not
    expect(screen.getAllByRole('button', { name: /^Call / })).toHaveLength(8);
  });

  it('starts with "All" selected and no reset button', async () => {
    await renderScreen();
    expect(screen.getByRole('tab', { name: 'All' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Pending' })).not.toBeSelected();
    expect(screen.queryByLabelText(/Reset uploaded leads/)).toBeNull();
  });

  it('renders only masked phone numbers (the raw digits never appear)', async () => {
    await renderScreen();
    const tree = JSON.stringify(screen.toJSON());
    for (const raw of ['9820112345', '9819234567', '9867345678', '9890123456']) {
      expect(tree).not.toContain(raw);
    }
  });

  it('touches the network only through the sync layer', () => {
    // Telecalling shares its queue and logs with the server (owner decision, 2026-11-29), but only
    // through the sync files: no screen or component talks to the network.
    const dir = path.join(__dirname, '..', '..', 'src', 'features', 'telecalling');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(dir);
    expect(files.length).toBeGreaterThan(10);
    const allowed = ['useTelecallingSync.ts', 'sync.ts'];
    for (const file of files) {
      if (allowed.includes(path.basename(file))) continue;
      const source = fs.readFileSync(file, 'utf8');
      expect(source).not.toMatch(
        /from ['"]axios['"]|from ['"]@\/api|fetch\(|XMLHttpRequest|WebSocket/,
      );
    }
  });
});

describe('search and filter tabs', () => {
  it('narrows by name and updates the count pill', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('Search name/phone...'), 'sharma');
    expect(screen.getByLabelText('1 leads')).toBeOnTheScreen();
    expect(screen.getByText('Rahul Sharma')).toBeOnTheScreen();
    expect(screen.queryByText('Neha Joshi')).toBeNull();
  });

  it('finds a lead by its raw digits without ever showing them', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('Search name/phone...'), '9867');
    expect(screen.getByText('Amit Kulkarni')).toBeOnTheScreen();
    expect(screen.queryByText('9867345678')).toBeNull();
  });

  it('shows the no-match message and recovers when the search is cleared', async () => {
    await renderScreen();
    const input = screen.getByPlaceholderText('Search name/phone...');
    await fireEvent.changeText(input, 'zzz');
    expect(screen.getByText('No contacts match your search')).toBeOnTheScreen();
    expect(
      screen.getByText('Try adjusting your search query or switching tabs.'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(input, '');
    expect(screen.getByText('Rahul Sharma')).toBeOnTheScreen();
  });

  it('Done shows the two completed leads, Pending the other six', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Done' }));
    expect(screen.getByRole('tab', { name: 'Done' })).toBeSelected();
    expect(screen.getByLabelText('2 leads')).toBeOnTheScreen();
    expect(screen.getByText('Priya Deshmukh')).toBeOnTheScreen();
    expect(screen.queryByText('Rahul Sharma')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Pending' }));
    expect(screen.getByLabelText('6 leads')).toBeOnTheScreen();
    expect(screen.queryByText('Priya Deshmukh')).toBeNull();
  });
});

describe('call flow', () => {
  it('Call opens the dialer: DIALING... and 00:00, then CONNECTED after 1.4 s', async () => {
    await renderScreen();
    expect(screen.queryByText('End Call')).toBeNull();

    await fireEvent.press(callButton('Rahul Sharma'));
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'End Call' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'End call with Rahul Sharma' })).toBeOnTheScreen();
    expect(screen.getByText('In Call')).toBeOnTheScreen();

    await advance(1300);
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
    await advance(200);
    expect(screen.getByText('CONNECTED')).toBeOnTheScreen();
  });

  it('the dialer button opens a dial pad and calls a typed number', async () => {
    await renderScreen();
    expect(screen.queryByRole('button', { name: 'Call this number' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open dialer' }));

    // Nothing to call until a number is typed.
    expect(screen.getByRole('button', { name: 'Call this number' })).toBeDisabled();
    for (const d of ['9', '8', '7', '6', '5']) {
      await fireEvent.press(screen.getByRole('button', { name: `digit ${d}` }));
    }
    expect(screen.getByLabelText('Number 98765')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete last digit' }));
    expect(screen.getByLabelText('Number 9876')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Call this number' }));
    // The pad closes and the call starts like any other, with the number joined to the queue.
    expect(screen.queryByRole('button', { name: 'Call this number' })).toBeNull();
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
    expect(screen.getAllByText('Dialled number').length).toBeGreaterThan(0);
  });

  it('counts the timer once per second, only while connected', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(1300); // still dialing: ticks at 1000 do not count
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    await advance(3100); // connected at 1400; ticks at 2000, 3000, 4000
    expect(screen.getByText('00:03')).toBeOnTheScreen();
  });

  it('shows the dialer controls with Speaker on by default', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    expect(screen.getByRole('switch', { name: 'Speaker' })).toBeChecked();
    for (const name of ['Mute', 'Record', 'Keypad']) {
      expect(screen.getByRole('switch', { name })).not.toBeChecked();
    }
    for (const chip of ['Interested', 'Follow Up', 'RNR', 'Busy', 'Not Interested']) {
      expect(screen.getByRole('radio', { name: chip })).toBeOnTheScreen();
    }
  });

  it('toggles the controls and selects one disposition at a time', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));

    await fireEvent.press(screen.getByRole('switch', { name: 'Mute' }));
    expect(screen.getByRole('switch', { name: 'Mute' })).toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: 'Speaker' }));
    expect(screen.getByRole('switch', { name: 'Speaker' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: 'Record' }));
    expect(screen.getByRole('switch', { name: 'Record' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Busy' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'RNR' }));
    expect(screen.getByRole('radio', { name: 'RNR' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Busy' })).not.toBeChecked();
  });

  it('shows the keypad with an empty display and appends the pressed keys', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    expect(screen.queryByRole('button', { name: 'pound' })).toBeNull();

    await fireEvent.press(screen.getByRole('switch', { name: 'Keypad' }));
    expect(screen.getByText('—')).toBeOnTheScreen();
    for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
      expect(screen.getByRole('button', { name: key })).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole('button', { name: '1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'star' }));
    await fireEvent.press(screen.getByRole('button', { name: 'pound' }));
    expect(screen.getByText('1*#')).toBeOnTheScreen();
  });

  it('End Call completes the lead, closes the dialer and logs the call', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(4400);
    await fireEvent.press(screen.getByRole('radio', { name: 'Interested' }));
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));

    expect(screen.queryByText('End Call')).toBeNull();
    expect(screen.queryByText('CONNECTED')).toBeNull();
    // The row is now "Called • 00:03" with a green Call button again.
    expect(screen.getByText('Called • 00:03')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Call Rahul Sharma' })).toBeOnTheScreen();
    // The lead is selected: its history shows one log.
    expect(screen.getByText('1 call')).toBeOnTheScreen();
    expect(screen.getByText('Interested')).toBeOnTheScreen();
    expect(screen.getByText('00:03', { exact: true })).toBeOnTheScreen();
  });

  it('the red In Call button in the queue also ends the call', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Neha Joshi'));
    await fireEvent.press(screen.getByRole('button', { name: 'End call with Neha Joshi' }));
    expect(screen.queryByText('DIALING...')).toBeNull();
    expect(screen.getByText('Completed')).toBeOnTheScreen();
  });

  it('defaults the logged disposition to "Completed"', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Amit Kulkarni'));
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
    expect(screen.getByText('Completed')).toBeOnTheScreen();
  });

  it('calling another lead ends the first call and starts the second', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(2500);
    await fireEvent.press(callButton('Amit Kulkarni'));

    expect(screen.getAllByText('In Call')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'End call with Amit Kulkarni' })).toBeOnTheScreen();
    expect(screen.getByText(/^Called • 00:0\d$/)).toBeOnTheScreen(); // Rahul, no longer stuck in a call
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
  });
});

describe('Lead details with call history', () => {
  it('shows no details until a lead is tapped, but the latest call is under its name', async () => {
    await renderScreen();
    expect(screen.queryByText('CALLING HISTORY & LOGS')).toBeNull();
    // The seeded call of Priya Deshmukh is visible on her row, without opening anything.
    expect(screen.getByText(/Interested - Follow Up Scheduled · Earlier/)).toBeOnTheScreen();
    expect(screen.queryByText('No calls made to this lead yet.')).toBeNull();
  });

  it('opens one lead at a time, attached to it, and closes it on a second tap', async () => {
    await renderScreen();
    await fireEvent.press(selectRow('Neha Joshi'));
    expect(screen.getAllByText('CALLING HISTORY & LOGS')).toHaveLength(1);
    expect(screen.getByLabelText('Call history of Neha Joshi')).toBeOnTheScreen();

    // Opening another closes the first.
    await fireEvent.press(selectRow('Priya Deshmukh'));
    expect(screen.getAllByText('CALLING HISTORY & LOGS')).toHaveLength(1);
    expect(screen.queryByLabelText('Call history of Neha Joshi')).toBeNull();
    expect(screen.getByLabelText('Call history of Priya Deshmukh')).toBeOnTheScreen();

    await fireEvent.press(selectRow('Priya Deshmukh'));
    expect(screen.queryByText('CALLING HISTORY & LOGS')).toBeNull();
  });

  it('selecting a lead with no calls shows "0 calls" and the empty message', async () => {
    await renderScreen();
    await fireEvent.press(selectRow('Neha Joshi'));
    expect(screen.getByText('0 calls')).toBeOnTheScreen();
    expect(screen.getByText('CALLING HISTORY & LOGS')).toBeOnTheScreen();
    expect(screen.getByText('No calls made to this lead yet.')).toBeOnTheScreen();
    expect(selectRow('Neha Joshi')).toBeSelected();
  });

  it('selecting a completed lead shows its seeded log', async () => {
    await renderScreen();
    await fireEvent.press(selectRow('Priya Deshmukh'));
    expect(screen.getByText('1 call')).toBeOnTheScreen();
    expect(screen.getByText('Earlier')).toBeOnTheScreen();
    expect(screen.getByText('Interested - Follow Up Scheduled')).toBeOnTheScreen();
    expect(
      screen.getByText('Interested in business loan of 25 Lakhs. Follow up on Monday.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('02:22')).toBeOnTheScreen();
  });
});

describe('Upload Leads', () => {
  it('loads a CSV: success banner, leads ADDED to the queue, reset button', async () => {
    pick.mockResolvedValue(
      pickedFile('leads.csv', 'Name,Phone Number\nTest One,9000000001\nTest Two,9000000002\n'),
    );
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));

    expect(
      await screen.findByText('Successfully loaded 2 contacts from "leads.csv"!'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('10 leads')).toBeOnTheScreen(); // 8 existing + 2 uploaded
    expect(screen.getByText('Test One')).toBeOnTheScreen();
    expect(screen.getByText('Rahul Sharma')).toBeOnTheScreen(); // the old data is kept
    // The picker offers only spreadsheet files: .xlsx and .csv.
    expect(pick).toHaveBeenCalledWith({ mimeTypes: LEADS_PICKER_MIME_TYPES });
    expect(LEADS_PICKER_MIME_TYPES).toContain('text/csv');
    expect(LEADS_PICKER_MIME_TYPES).not.toContain('*/*');

    // The red X restores the seed data and clears the banner.
    await fireEvent.press(screen.getByLabelText('Reset uploaded leads (leads.csv)'));
    expect(screen.getByLabelText('8 leads')).toBeOnTheScreen();
    expect(screen.getByText('Rahul Sharma')).toBeOnTheScreen();
    expect(screen.queryByText(/Successfully loaded/)).toBeNull();
    expect(screen.queryByLabelText(/Reset uploaded leads/)).toBeNull();
  });

  it('keeps call logs and the selection after an upload', async () => {
    pick.mockResolvedValue(pickedFile('leads.csv', 'Name,Phone Number\nTest One,9000000001\n'));
    await renderScreen();
    await fireEvent.press(selectRow('Priya Deshmukh'));
    expect(screen.getByText('1 call')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    await screen.findByText(/Successfully loaded 1 contacts/);
    expect(screen.getByText('1 call')).toBeOnTheScreen();
    expect(screen.getByText('Earlier')).toBeOnTheScreen();
  });

  it.each([
    ['notes.txt', 'x', UPLOAD_MESSAGES.invalidType],
    ['old.xls', 'x', UPLOAD_MESSAGES.legacyXls],
    ['leads.csv', 'Name,Email\nA,b', /^Invalid file structure!/],
    ['leads.csv', 'Name,Phone Number', UPLOAD_MESSAGES.notEnoughData],
    ['leads.csv', 'Name,Phone Number\nA,', UPLOAD_MESSAGES.noValidRows],
  ])('shows the red banner for %s and keeps the queue', async (name, content, message) => {
    pick.mockResolvedValue(pickedFile(name, content));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));

    const banner = await screen.findByRole('alert');
    expect(within(banner).getByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText('8 leads')).toBeOnTheScreen();
    expect(screen.getByText('Rahul Sharma')).toBeOnTheScreen();
  });

  it('shows the too-large message for a file over 5 MB', async () => {
    pick.mockResolvedValue(pickedFile('big.csv', 'Name,Phone Number\nA,1', 6 * 1024 * 1024));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    expect(await screen.findByText(UPLOAD_MESSAGES.tooLarge)).toBeOnTheScreen();
  });

  it('does nothing when the picker is cancelled', async () => {
    pick.mockResolvedValue({ canceled: true, result: null });
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('8 leads')).toBeOnTheScreen();
  });

  it('shows a generic message if the picker itself fails', async () => {
    pick.mockRejectedValue(new Error('permission denied for /storage/emulated/0/secret'));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    expect(await screen.findByText(UPLOAD_MESSAGES.unreadable)).toBeOnTheScreen();
    expect(screen.queryByText(/secret/)).toBeNull();
  });

  it('replaces an earlier success with an error after a bad second upload', async () => {
    pick
      .mockResolvedValueOnce(pickedFile('ok.csv', 'Name,Phone Number\nTest One,9000000001\n'))
      .mockResolvedValueOnce(pickedFile('bad.txt', 'x'));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    await screen.findByText(/Successfully loaded/);
    await fireEvent.press(screen.getByRole('button', { name: 'Upload Leads' }));
    expect(await screen.findByText(UPLOAD_MESSAGES.invalidType)).toBeOnTheScreen();
    expect(screen.queryByText(/Successfully loaded/)).toBeNull();
    expect(screen.getByText('Test One')).toBeOnTheScreen();
  });
});

describe('Sample template', () => {
  it('writes the CSV to the cache and opens the share sheet', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sample' }));
    await act(async () => {});

    expect(sharing.shareAsync).toHaveBeenCalledTimes(1);
    const [uri, options] = sharing.shareAsync.mock.calls[0]!;
    expect(uri).toBe('file:///cache/telecalling_sample_template.csv');
    expect(options).toMatchObject({ mimeType: 'text/csv' });
    const written = FakeFile.instances.find((f) => f.uri === uri)?.written ?? '';
    expect(written.startsWith('Name,Phone Number\r\n')).toBe(true);
    expect(written).toContain('Rahul Sharma,9820112345');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a message when sharing is not available', async () => {
    sharing.isAvailableAsync.mockResolvedValue(false);
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sample' }));
    expect(await screen.findByText(SAMPLE_SHARE_ERROR)).toBeOnTheScreen();
    expect(sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('shows a message when the share sheet fails', async () => {
    sharing.shareAsync.mockRejectedValue(new Error('boom'));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sample' }));
    expect(await screen.findByText(SAMPLE_SHARE_ERROR)).toBeOnTheScreen();
  });
});

describe('motion and cleanup', () => {
  it('animates the waveform and pulse ring while connected', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    expect(
      screen.queryAllByTestId('wave-bar-animated', { includeHiddenElements: true }),
    ).toHaveLength(0);
    await advance(1500);
    expect(
      screen.getAllByTestId('wave-bar-animated', { includeHiddenElements: true }),
    ).toHaveLength(13);
    expect(screen.getByTestId('pulse-ring', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('stops the animation when muted', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(1500);
    await fireEvent.press(screen.getByRole('switch', { name: 'Mute' }));
    expect(
      screen.queryAllByTestId('wave-bar-animated', { includeHiddenElements: true }),
    ).toHaveLength(0);
  });

  it('uses no looping animation when the OS asks for reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(1500);
    expect(screen.getByText('CONNECTED')).toBeOnTheScreen();
    expect(
      screen.queryAllByTestId('wave-bar-animated', { includeHiddenElements: true }),
    ).toHaveLength(0);
    expect(screen.queryByTestId('pulse-ring', { includeHiddenElements: true })).toBeNull();
  });

  it('clears every interval and stops all looping animation when the screen unmounts mid-call', async () => {
    const created = new Set<unknown>();
    const realSet = global.setInterval;
    const realClear = global.clearInterval;
    jest.spyOn(global, 'setInterval').mockImplementation(((
      ...args: Parameters<typeof setInterval>
    ) => {
      const id = realSet(...args);
      created.add(id);
      return id;
    }) as typeof setInterval);
    jest.spyOn(global, 'clearInterval').mockImplementation(((
      id: Parameters<typeof clearInterval>[0],
    ) => {
      created.delete(id);
      realClear(id);
    }) as typeof clearInterval);

    const { unmount } = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <TelecallingScreen dialer={simulatedDialer} />
      </SafeAreaProvider>,
    );
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(2000);
    expect(created.size).toBeGreaterThan(0); // the call clock is running
    expect(jest.getTimerCount()).toBeGreaterThan(0); // and the waveform is looping

    await unmount();
    expect(created.size).toBe(0); // every interval started by the screen was cleared

    // Nothing keeps re-scheduling itself: advancing time does not grow the pending timers.
    const pending = jest.getTimerCount();
    await advance(10_000);
    expect(jest.getTimerCount()).toBeLessThanOrEqual(pending);
  });
});
