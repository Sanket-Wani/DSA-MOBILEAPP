import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createInitialState, telecallingReducer } from '@/features/telecalling/callState';
import { createAndroidDialer, type DsaDialerNative } from '@/features/telecalling/dialer/android';
import { TelecallingScreen } from '@/features/telecalling/TelecallingScreen';
import { CALL_NOTICE } from '@/features/telecalling/useTelecalling';

import { createFakeDialer } from '../helpers/fakeDialer';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type Fake = ReturnType<typeof createFakeDialer>;

async function renderWith(fake: Fake) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TelecallingScreen dialer={fake.dialer} />
    </SafeAreaProvider>,
  );
}

const flush = () => act(async () => {});
const pressCall = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name: `Call ${name}` }));
  await flush();
};

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

describe('reducer: real call events', () => {
  const started = () =>
    telecallingReducer(createInitialState(), {
      type: 'startCall',
      contactId: 'lead-1',
      at: new Date(2026, 10, 28, 10, 0),
    });
  const id = createInitialState().contacts[0]!.id;
  const begin = () =>
    telecallingReducer(createInitialState(), { type: 'startCall', contactId: id, at: new Date() });

  it('connected stores the connect time and starts the timer at 0', () => {
    const s = telecallingReducer(begin(), { type: 'connected', connectedAtMs: 1_000_000 });
    expect(s.activeCall).toMatchObject({
      status: 'connected',
      connectedAtMs: 1_000_000,
      duration: 0,
    });
  });

  it('connected is ignored unless the call is dialing', () => {
    const idle = createInitialState();
    expect(telecallingReducer(idle, { type: 'connected', connectedAtMs: 1 })).toBe(idle);
  });

  it('tick counts from the connect time, not by adding one', () => {
    const connected = telecallingReducer(begin(), { type: 'connected', connectedAtMs: 1_000_000 });
    const s = telecallingReducer(connected, { type: 'tick', nowMs: 1_065_900 });
    expect(s.activeCall?.duration).toBe(65);
  });

  it('tick without a clock still adds one second (simulation)', () => {
    const connected = telecallingReducer(begin(), { type: 'connect' });
    expect(telecallingReducer(connected, { type: 'tick' }).activeCall?.duration).toBe(1);
  });

  it('callEnded freezes the duration and keeps the call for the outcome', () => {
    const connected = telecallingReducer(begin(), { type: 'connected', connectedAtMs: 0 });
    const ended = telecallingReducer(connected, { type: 'callEnded', nowMs: 12_400 });
    expect(ended.activeCall).toMatchObject({ status: 'ended', duration: 12 });
    // further ticks and a second callEnded change nothing
    expect(telecallingReducer(ended, { type: 'tick', nowMs: 99_000 })).toBe(ended);
    expect(telecallingReducer(ended, { type: 'callEnded', nowMs: 99_000 })).toBe(ended);
    const done = telecallingReducer(ended, { type: 'endCall', at: new Date() });
    expect(done.activeCall).toBeNull();
    expect(done.contacts.find((c) => c.id === id)).toMatchObject({
      status: 'completed',
      callDuration: 12,
    });
  });

  it('a call that never connected ends with 0 seconds', () => {
    const ended = telecallingReducer(begin(), { type: 'callEnded', nowMs: 5000 });
    expect(ended.activeCall).toMatchObject({ status: 'ended', duration: 0 });
  });

  it('abortCall undoes startCall and restores the lead', () => {
    const s = telecallingReducer(begin(), { type: 'abortCall' });
    expect(s.activeCall).toBeNull();
    expect(s.contacts.find((c) => c.id === id)?.status).toBe('pending');
    expect(started().activeCall).toBeNull(); // unknown lead id is a no-op
  });

  it('logDialled writes a Dialled log without duration', () => {
    const s = telecallingReducer(createInitialState(), {
      type: 'logDialled',
      contactId: id,
      at: new Date(2026, 10, 28, 10, 0),
    });
    expect(s.callLogs[id]![0]).toMatchObject({ disposition: 'Dialled', duration: 0 });
    expect(s.contacts.find((c) => c.id === id)).toMatchObject({
      status: 'completed',
      callDuration: 0,
    });
    expect(s.activeCall).toBeNull();
  });

  it('never stores the raw number in the active call', () => {
    expect(JSON.stringify(begin().activeCall)).not.toContain('9820112345');
  });
});

describe('Android flow (native dialer)', () => {
  it('asks to become the default phone app first; declining places no call', async () => {
    const fake = createFakeDialer();
    fake.mocks.isDefaultDialer.mockResolvedValue(false);
    fake.mocks.requestDefaultDialer.mockResolvedValue(false);
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(fake.mocks.requestDefaultDialer).toHaveBeenCalledTimes(1);
    expect(fake.mocks.placeCall).not.toHaveBeenCalled();
    expect(screen.getByText(CALL_NOTICE.needDefault)).toBeOnTheScreen();
    expect(screen.queryByText('End Call')).toBeNull();
  });

  it('does not ask again when DSA is already the default app', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(fake.mocks.requestDefaultDialer).not.toHaveBeenCalled();
  });

  it('stops with a message when phone permission is denied', async () => {
    const fake = createFakeDialer();
    fake.mocks.ensurePermissions.mockResolvedValue(false);
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(fake.mocks.placeCall).not.toHaveBeenCalled();
    expect(screen.getByText(CALL_NOTICE.needPermission)).toBeOnTheScreen();
  });

  it('says so when the phone has no SIM', async () => {
    const fake = createFakeDialer({ sims: [] });
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(screen.getByText(CALL_NOTICE.noSim)).toBeOnTheScreen();
    expect(fake.mocks.placeCall).not.toHaveBeenCalled();
  });

  it('one SIM: dials at once with the cleaned number and shows DIALING', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(fake.mocks.placeCall).toHaveBeenCalledWith('9820112345', 'sim-a');
    expect(screen.queryByText('Call with which SIM?')).toBeNull();
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
  });

  it('two SIMs: shows the picker, and the chosen SIM is the one used', async () => {
    const fake = createFakeDialer({
      sims: [
        { id: 'sim-a', label: 'Airtel', slot: 1 },
        { id: 'sim-b', label: 'Jio', slot: 2 },
      ],
    });
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(screen.getByText('Call with which SIM?')).toBeOnTheScreen();
    expect(fake.mocks.placeCall).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Jio, SIM 2' }));
    await flush();
    expect(fake.mocks.placeCall).toHaveBeenCalledWith('9820112345', 'sim-b');
    expect(screen.queryByText('Call with which SIM?')).toBeNull();
  });

  it('cancelling the picker places no call and starts no call view', async () => {
    const fake = createFakeDialer({
      sims: [
        { id: 'sim-a', label: 'Airtel', slot: 1 },
        { id: 'sim-b', label: 'Jio', slot: 2 },
      ],
    });
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    await flush();
    expect(fake.mocks.placeCall).not.toHaveBeenCalled();
    expect(screen.queryByText('DIALING...')).toBeNull();
  });

  it('follows the real call: CONNECTED from the phone, CALL ENDED when the other side hangs up', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();

    await act(async () => fake.emit({ state: 'connected', connectedAtMs: Date.now() }));
    expect(screen.getByText('CONNECTED')).toBeOnTheScreen();

    await act(async () => fake.emit({ state: 'ended' }));
    expect(screen.getByText('CALL ENDED')).toBeOnTheScreen();
    // The other side hung up, so End Call must not hang up again.
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
    expect(fake.mocks.hangUp).not.toHaveBeenCalled();
    expect(screen.getAllByText(/^Called • /)).toHaveLength(3); // 2 seeded + this call
  });

  it('End Call hangs up a live call', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    await act(async () => fake.emit({ state: 'connected', connectedAtMs: Date.now() }));
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
    expect(fake.mocks.hangUp).toHaveBeenCalledTimes(1);
  });

  it('ignores calls that did not start from this screen', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    await act(async () =>
      fake.emit({ state: 'connected', connectedAtMs: Date.now(), outgoing: false }),
    );
    expect(screen.getByText('DIALING...')).toBeOnTheScreen();
  });

  it('shows a message and restores the lead when the phone refuses the call', async () => {
    const fake = createFakeDialer();
    fake.mocks.placeCall.mockRejectedValue(new Error('boom: secret detail'));
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(screen.getByText(CALL_NOTICE.failed)).toBeOnTheScreen();
    expect(screen.queryByText(/secret detail/)).toBeNull(); // raw native text is never shown
    expect(screen.queryByText('DIALING...')).toBeNull();
    expect(screen.getByRole('button', { name: 'Call Rahul Sharma' })).toBeOnTheScreen();
  });

  it('never renders the phone number, masked or raw', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    const tree = JSON.stringify(screen.toJSON());
    expect(tree).not.toContain('9820112345');
    expect(tree).not.toMatch(/\*{4}/);
  });
});

describe('iOS flow (system dialer)', () => {
  it('opens the system dialer and logs the call as Dialled', async () => {
    const fake = createFakeDialer({ mode: 'system' });
    await renderWith(fake);
    await pressCall('Rahul Sharma');
    expect(fake.mocks.placeCall).toHaveBeenCalledWith('9820112345');
    expect(fake.mocks.requestDefaultDialer).not.toHaveBeenCalled();
    expect(screen.queryByText('DIALING...')).toBeNull();
    expect(screen.getByText('Dialled')).toBeOnTheScreen(); // selected lead's history
  });
});

describe('default phone app row', () => {
  it('shows the state and asks to set the default when it is not', async () => {
    const fake = createFakeDialer();
    fake.mocks.isDefaultDialer.mockResolvedValue(false);
    await renderWith(fake);
    await flush();
    expect(screen.getByText('Set DSA as your phone app to place calls')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Set DSA as default phone app' }));
    expect(fake.mocks.requestDefaultDialer).toHaveBeenCalled();
  });

  it('shows nothing at all once it already is the default', async () => {
    const fake = createFakeDialer();
    await renderWith(fake);
    await flush();
    expect(screen.queryByText('DSA is your phone app')).toBeNull();
    expect(screen.queryByText(/phone app/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change default phone app' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set DSA as default phone app' })).toBeNull();
  });

  it('is hidden when there is no such thing (iOS, Expo Go)', async () => {
    const fake = createFakeDialer({ mode: 'simulated' });
    await renderWith(fake);
    await flush();
    expect(screen.queryByText(/phone app/)).toBeNull();
  });
});

describe('Android wrapper', () => {
  const native = () =>
    ({
      isDefaultDialer: jest.fn(() => true),
      requestDefaultDialer: jest.fn(async () => true),
      listSims: jest.fn(async () => []),
      placeCall: jest.fn(async () => undefined),
      hangUp: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    }) as unknown as jest.Mocked<DsaDialerNative>;

  it.each(['*123#', '#31#9820112345', '98', '', 'abc', '+1234567890123456'])(
    'refuses to dial %p (USSD and other non-numbers)',
    async (bad) => {
      const n = native();
      await expect(createAndroidDialer(n).placeCall(bad)).rejects.toThrow();
      expect(n.placeCall).not.toHaveBeenCalled();
    },
  );

  it('passes a valid number and the SIM to the native module', async () => {
    const n = native();
    await createAndroidDialer(n).placeCall('+919820112345', 'sim-b');
    expect(n.placeCall).toHaveBeenCalledWith('+919820112345', 'sim-b');
  });

  it('subscribe returns a working unsubscribe', () => {
    const n = native();
    const remove = jest.fn();
    n.addListener.mockReturnValue({ remove });
    createAndroidDialer(n).subscribe(() => undefined)();
    expect(remove).toHaveBeenCalled();
  });
});
