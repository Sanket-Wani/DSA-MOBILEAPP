import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { simulatedDialer } from '@/features/telecalling/dialer/simulated';
import { TelecallingScreen } from '@/features/telecalling/TelecallingScreen';

jest.mock('expo-file-system', () => ({
  File: class {
    static pickFileAsync = jest.fn();
  },
  Paths: { cache: { uri: 'file:///cache' } },
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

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

const callButton = (name: string) => screen.getByRole('button', { name: `Call ${name}` });
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });
const outcome = () => screen.queryByText('Quick Call Outcome');

/** The Android hardware back button calls the Modal's onRequestClose. */
const pressHardwareBack = () =>
  act(async () => {
    const modal = screen.root?.queryAll((node) => node.type === 'Modal')[0];
    (modal?.props.onRequestClose as () => void)();
  });

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('full-screen call view', () => {
  it("opens when Call is pressed, with the design's controls, in place of the in-page card", async () => {
    await renderScreen();
    expect(outcome()).toBeNull();
    await fireEvent.press(callButton('Rahul Sharma'));

    expect(outcome()).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back to queue' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Call history' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Rahul Sharma' })).toBeOnTheScreen();
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'End Call' })).toBeOnTheScreen();
    for (const name of ['Speaker', 'Mute', 'Record', 'Keypad']) {
      expect(screen.getByRole('switch', { name })).toBeOnTheScreen();
    }
    for (const chip of ['Interested', 'Follow Up', 'RNR', 'Busy', 'Not Interested']) {
      expect(screen.getByRole('radio', { name: chip })).toBeOnTheScreen();
    }
    // The in-page card is not shown at the same time (no duplicated controls).
    expect(screen.queryByRole('button', { name: 'Open call screen' })).toBeNull();

    await advance(1500);
    expect(screen.getByText('CONNECTED')).toBeOnTheScreen();
  });

  it('toggles keep their state (Speaker on by default, Mute on press)', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    expect(screen.getByRole('switch', { name: 'Speaker' })).toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: 'Mute' }));
    expect(screen.getByRole('switch', { name: 'Mute' })).toBeChecked();
  });

  it('the back arrow minimises it: the call keeps running and the in-page card shows', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(2500);

    await fireEvent.press(screen.getByRole('button', { name: 'Back to queue' }));
    expect(outcome()).toBeNull();
    expect(screen.getByRole('button', { name: 'Open call screen' })).toBeOnTheScreen();
    // Still on the call, and the clock keeps counting while minimised.
    expect(screen.getByRole('button', { name: 'End call with Rahul Sharma' })).toBeOnTheScreen();
    expect(screen.getByText('CONNECTED')).toBeOnTheScreen();
    await advance(2000);
    expect(screen.getByText('00:03')).toBeOnTheScreen();
  });

  it('tapping the in-page card reopens the full-screen view', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to queue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Open call screen' }));
    expect(outcome()).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open call screen' })).toBeNull();
  });

  it('the Android back button minimises it too', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await pressHardwareBack();
    expect(outcome()).toBeNull();
    expect(screen.getByRole('button', { name: 'Open call screen' })).toBeOnTheScreen();
  });

  it('End Call closes it and returns to the queue with the lead completed', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await advance(2500);
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
    expect(outcome()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open call screen' })).toBeNull();
    expect(screen.getByText('Called • 00:01')).toBeOnTheScreen();
  });

  it("shows the lead's call history over the call, then closes it", async () => {
    await renderScreen();
    await fireEvent.press(callButton('Priya Deshmukh')); // has a seeded "Earlier" log
    expect(screen.queryByTestId('call-history-sheet')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Call history' }));
    const sheet = screen.getByTestId('call-history-sheet');
    expect(within(sheet).getByText('Priya Deshmukh')).toBeOnTheScreen();
    expect(within(sheet).getByText('1 call')).toBeOnTheScreen();
    expect(within(sheet).getByText('Earlier')).toBeOnTheScreen();
    expect(within(sheet).getByText('Interested - Follow Up Scheduled')).toBeOnTheScreen();

    await fireEvent.press(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('call-history-sheet')).toBeNull();
    expect(outcome()).toBeOnTheScreen(); // still on the call
  });

  it('the Android back button closes the history before minimising the call', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('button', { name: 'Call history' }));
    await pressHardwareBack();
    expect(screen.queryByTestId('call-history-sheet')).toBeNull();
    expect(outcome()).toBeOnTheScreen();
  });

  it('the keypad replaces the outcome card and appends keys; closing it restores the outcome', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('switch', { name: 'Keypad' }));
    expect(outcome()).toBeNull();
    expect(screen.getByText('—')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '5' }));
    await fireEvent.press(screen.getByRole('button', { name: 'pound' }));
    expect(screen.getByText('5#')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('switch', { name: 'Keypad' }));
    expect(outcome()).toBeOnTheScreen();
  });

  it('keeps the chosen outcome when minimised and reopened, and logs it', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Follow Up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to queue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Open call screen' }));
    expect(screen.getByRole('radio', { name: 'Follow Up' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
    expect(screen.getByText('Follow Up')).toBeOnTheScreen();
  });

  it('a call on another lead opens its own full-screen view even if the first was minimised', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to queue' }));
    expect(outcome()).toBeNull();

    await fireEvent.press(callButton('Amit Kulkarni'));
    expect(outcome()).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Amit Kulkarni' })).toBeOnTheScreen();
  });

  it('a new call on the same lead opens full screen again after an earlier one was minimised', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to queue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'End call with Rahul Sharma' }));
    expect(outcome()).toBeNull();

    await fireEvent.press(callButton('Rahul Sharma'));
    expect(outcome()).toBeOnTheScreen();
  });

  it('never shows a raw phone number', async () => {
    await renderScreen();
    await fireEvent.press(callButton('Rahul Sharma'));
    expect(JSON.stringify(screen.toJSON())).not.toContain('9820112345');
  });
});
