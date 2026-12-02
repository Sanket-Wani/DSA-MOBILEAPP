import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { LeadWire, LogWire, PushBatch, TelecallingChanges } from '@/api/telecalling';
import { simulatedDialer } from '@/features/telecalling/dialer/simulated';
import {
  diffForPush,
  emptyKnown,
  leadFromWire,
  leadToWire,
  logFromWire,
  logToWire,
  markPushed,
} from '@/features/telecalling/sync';
import { TelecallingScreen } from '@/features/telecalling/TelecallingScreen';
import type { TelecallingSyncApi } from '@/features/telecalling/useTelecallingSync';
import type { CallLog, LeadContact } from '@/features/telecalling/types';

const lead = (id: string, over: Partial<LeadContact> = {}): LeadContact => ({
  id,
  name: `Lead ${id}`,
  rawPhone: '5550100000',
  maskedPhone: '55******00',
  status: 'pending',
  sort: 1,
  ...over,
});
const log = (id: string, over: Partial<CallLog> = {}): CallLog => ({
  id,
  timestamp: '29 Nov 2026, 10:30 AM',
  at: '2026-11-29T05:00:00.000Z',
  duration: 12,
  disposition: 'Interested',
  notes: 'n',
  ...over,
});

describe('conversion', () => {
  it("carries the server's recording id onto a call log, and none when there is none", () => {
    const wire = {
      id: 'g',
      lead_id: 'a',
      called_at: '2026-12-02T06:35:00.000Z',
      duration: 5,
      disposition: '',
      notes: '',
      deleted: false,
    };
    expect(
      logFromWire({ ...wire, recording: { id: 'r1', duration_sec: 5, size_bytes: 9 } }).recordingId,
    ).toBe('r1');
    expect(logFromWire({ ...wire, recording: null })).not.toHaveProperty('recordingId');
    expect(logFromWire(wire)).not.toHaveProperty('recordingId');
  });

  it('turns a lead into the server record and back', () => {
    const done = lead('a', {
      status: 'completed',
      callDuration: 90,
      disposition: 'RNR',
      notes: 'x',
    });
    const wire = leadToWire(done);
    expect(wire).toEqual({
      id: 'a',
      name: 'Lead a',
      phone: '5550100000',
      status: 'completed',
      call_duration: 90,
      disposition: 'RNR',
      notes: 'x',
      sort: 1,
    });
    expect(leadFromWire({ ...wire, deleted: false })).toMatchObject({
      id: 'a',
      rawPhone: '5550100000',
      maskedPhone: '55******00',
      status: 'completed',
      callDuration: 90,
      disposition: 'RNR',
    });
  });

  it('sends a lead on a call as it was, never as "in call"', () => {
    expect(leadToWire(lead('a', { status: 'in-call' })).status).toBe('pending');
  });

  it('keeps the call time of a log and never sends a dateless (seeded) one', () => {
    expect(logToWire(log('g'), 'a')).toMatchObject({
      lead_id: 'a',
      called_at: '2026-11-29T05:00:00.000Z',
    });
    expect(logToWire(log('g', { at: undefined }), 'a')).toBeNull();
    const back = logFromWire({
      ...(logToWire(log('g'), 'a') as Omit<LogWire, 'deleted'>),
      deleted: false,
    });
    expect(back).toMatchObject({ id: 'g', at: '2026-11-29T05:00:00.000Z', duration: 12 });
    expect(back.timestamp).toMatch(/2026/);
  });
});

describe('diffForPush', () => {
  it('sends what the server lacks, and then nothing', () => {
    const known = emptyKnown();
    const contacts = [lead('a'), lead('b', { sort: 2 })];
    const logs = { a: [log('g1')] };
    const batch = diffForPush(contacts, logs, known)!;
    expect(batch.leads?.map((l) => l.id)).toEqual(['a', 'b']);
    expect(batch.logs?.map((l) => l.id)).toEqual(['g1']);
    markPushed(known, batch);
    expect(diffForPush(contacts, logs, known)).toBeNull();
  });

  it('sends only the lead that changed, and a new log', () => {
    const known = emptyKnown();
    markPushed(known, diffForPush([lead('a'), lead('b')], {}, known)!);
    const batch = diffForPush(
      [lead('a', { status: 'completed', callDuration: 5, disposition: 'Busy' }), lead('b')],
      { a: [log('g2')] },
      known,
    )!;
    expect(batch.leads?.map((l) => l.id)).toEqual(['a']);
    expect(batch.logs?.map((l) => l.id)).toEqual(['g2']);
  });

  it('leaves a known lead alone while it is on a call, but sends a new one at once', () => {
    const known = emptyKnown();
    markPushed(known, diffForPush([lead('a')], {}, known)!);
    expect(diffForPush([lead('a', { status: 'in-call' })], {}, known)).toBeNull();
    const fresh = diffForPush([lead('a'), lead('n', { status: 'in-call' })], {}, known)!;
    expect(fresh.leads).toEqual([expect.objectContaining({ id: 'n', status: 'pending' })]);
  });

  it('deletes what is gone from the phone (a reset), leads and logs', () => {
    const known = emptyKnown();
    markPushed(known, diffForPush([lead('a'), lead('b')], { a: [log('g1')] }, known)!);
    const batch = diffForPush([lead('a')], {}, known)!;
    expect(batch.deleteLeadIds).toEqual(['b']);
    expect(batch.deleteLogIds).toEqual(['g1']);
  });
});

// ---- the screen against a fake server ----

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function fakeServer(initial: TelecallingChanges) {
  const pushes: PushBatch[] = [];
  let waiting: ((c: TelecallingChanges) => void) | null = null;
  const api: TelecallingSyncApi = {
    snapshot: async () => initial,
    changes: (_since, signal) =>
      new Promise((resolve, reject) => {
        waiting = resolve;
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    push: async (batch) => {
      pushes.push(batch);
      return initial.rev + pushes.length;
    },
  };
  return {
    api,
    pushes,
    /** Another device changes something: the waiting long poll returns it. */
    emit: (changes: TelecallingChanges) => waiting?.(changes),
  };
}

const wireLead = (id: string, name: string, over: Partial<LeadWire> = {}): LeadWire => ({
  id,
  name,
  phone: '5550199999',
  status: 'pending',
  call_duration: 0,
  disposition: '',
  notes: '',
  sort: 1,
  deleted: false,
  ...over,
});

async function renderWith(api: TelecallingSyncApi) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TelecallingScreen dialer={simulatedDialer} sync={api} />
    </SafeAreaProvider>,
  );
}
const flush = () => act(async () => {});
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe('Telecalling in step with the server', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('leaves an empty server empty: the phone makes up no leads and sends none', async () => {
    const server = fakeServer({ rev: 0, leads: [], logs: [] });
    await renderWith(server.api);
    await flush();
    expect(server.pushes).toHaveLength(0);
    expect(screen.queryByText('Rahul Sharma')).toBeNull(); // no demo data when the server is the source
    expect(screen.getByText('No leads yet')).toBeOnTheScreen();
    // Nothing is shown while in step: only a problem (connecting, offline) is.
    expect(screen.queryByText(/Live: in step with the server/)).toBeNull();
  });

  it('shows the server queue and its logs instead of its own when the server has them', async () => {
    const logs: LogWire[] = [
      {
        id: 'g1',
        lead_id: 's1',
        called_at: '2026-11-28T05:00:00.000Z',
        duration: 61,
        disposition: 'Interested',
        notes: '',
        deleted: false,
      },
    ];
    const server = fakeServer({
      rev: 7,
      leads: [wireLead('s1', 'Server Lead', { status: 'completed', call_duration: 61 })],
      logs,
    });
    await renderWith(server.api);
    await flush();
    expect(screen.getByText('Server Lead')).toBeOnTheScreen();
    expect(screen.queryByText('Rahul Sharma')).toBeNull();
    // Its latest call is right under the name, with no tap.
    expect(screen.getByText(/Interested · .*2026/)).toBeOnTheScreen();
    expect(server.pushes).toHaveLength(0); // nothing to send: the phone just took the server's
  });

  it('shows a change made on another device as it happens', async () => {
    const server = fakeServer({ rev: 3, leads: [wireLead('s1', 'First Lead')], logs: [] });
    await renderWith(server.api);
    await flush();
    expect(screen.queryByText('Second Lead')).toBeNull();

    server.emit({
      rev: 4,
      leads: [
        wireLead('s2', 'Second Lead', { sort: 2 }),
        wireLead('s1', 'First Lead', {
          status: 'completed',
          call_duration: 30,
          disposition: 'RNR',
        }),
      ],
      logs: [
        {
          id: 'g9',
          lead_id: 's1',
          called_at: '2026-11-29T06:00:00.000Z',
          duration: 30,
          disposition: 'RNR',
          notes: '',
          deleted: false,
        },
      ],
    });
    await flush();
    expect(screen.getByText('Second Lead')).toBeOnTheScreen();
    expect(screen.getByText(/RNR · .*2026/)).toBeOnTheScreen();
    expect(screen.getByText('Called • 00:30')).toBeOnTheScreen();

    // And a lead deleted elsewhere disappears.
    server.emit({ rev: 5, leads: [wireLead('s2', 'Second Lead', { deleted: true })], logs: [] });
    await flush();
    expect(screen.queryByText('Second Lead')).toBeNull();
  });

  it('sends a number dialled on this phone to the server, and does not send it twice', async () => {
    const server = fakeServer({ rev: 3, leads: [wireLead('s1', 'First Lead')], logs: [] });
    await renderWith(server.api);
    await flush();

    await fireEvent.press(screen.getByRole('button', { name: 'Open dialer' }));
    for (const d of ['9', '8', '7']) {
      await fireEvent.press(screen.getByRole('button', { name: `digit ${d}` }));
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Call this number' }));
    await advance(500);
    expect(server.pushes).toHaveLength(1);
    expect(server.pushes[0]!.leads).toEqual([
      expect.objectContaining({ name: '987', phone: '987' }),
    ]);

    await advance(2000);
    expect(server.pushes).toHaveLength(1); // nothing new: not sent again

    // End the call, so no timers are left running into the next test.
    await fireEvent.press(screen.getByRole('button', { name: 'End Call' }));
  });

  it('says so when the server cannot be reached, and shows no made-up leads', async () => {
    // Real timers here: the retry waits are real, and the screen is closed (stopping them) when the test ends.
    jest.useRealTimers();
    let tries = 0;
    const api: TelecallingSyncApi = {
      snapshot: async () => {
        tries += 1;
        throw new Error('network');
      },
      changes: async () => {
        throw new Error('network');
      },
      push: async () => 0,
    };
    await renderWith(api);
    await flush();
    expect(tries).toBeGreaterThan(0);
    expect(
      screen.getByText('○ Offline: changes will be sent when the server is back'),
    ).toBeOnTheScreen();
    // Nothing is invented while it cannot be reached.
    expect(screen.queryByText('Rahul Sharma')).toBeNull();
    expect(screen.getByText('No leads yet')).toBeOnTheScreen();
  });
});
