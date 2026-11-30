import {
  createInitialState,
  telecallingReducer,
  type TelecallingAction,
  type TelecallingState,
} from '@/features/telecalling/callState';
import { INITIAL_LEADS } from '@/features/telecalling/seed';
import type { LeadContact } from '@/features/telecalling/types';

const AT = new Date(2026, 0, 4, 10, 30);
const AT_TEXT = '04 Jan 2026, 10:30 AM';

function run(state: TelecallingState, ...actions: TelecallingAction[]): TelecallingState {
  return actions.reduce(telecallingReducer, state);
}

const lead = (id: string): LeadContact => {
  const found = createInitialState().contacts.find((c) => c.id === id);
  if (!found) throw new Error(`no lead ${id}`);
  return found;
};

describe('initial state (web seed)', () => {
  const state = createInitialState();

  it('has the 8 seed leads, two already completed', () => {
    expect(state.contacts).toHaveLength(8);
    expect(state.contacts.filter((c) => c.status === 'completed').map((c) => c.name)).toEqual([
      'Priya Deshmukh',
      'Vikram Patil',
    ]);
  });

  it('seeds one "Earlier" log for each completed lead', () => {
    expect(Object.keys(state.callLogs).sort()).toEqual(['lead-dummy-2', 'lead-dummy-5']);
    expect(state.callLogs['lead-dummy-2']).toEqual([
      {
        id: 'seed-lead-dummy-2',
        timestamp: 'Earlier',
        duration: 142,
        disposition: 'Interested - Follow Up Scheduled',
        notes: 'Interested in business loan of 25 Lakhs. Follow up on Monday.',
      },
    ]);
  });

  it('starts idle with nothing selected and no banners', () => {
    expect(state).toMatchObject({
      selectedId: null,
      activeCall: null,
      uploadedFileName: null,
      uploadError: null,
      uploadSuccess: null,
    });
  });

  it('does not share mutable data with the seed constant', () => {
    const s = createInitialState();
    s.contacts[0]!.name = 'Changed';
    expect(INITIAL_LEADS[0]!.name).toBe('Rahul Sharma');
  });

  it('stores masked numbers consistent with the raw ones', () => {
    for (const c of INITIAL_LEADS) {
      expect(c.maskedPhone.startsWith(c.rawPhone.slice(0, 2))).toBe(true);
      expect(c.maskedPhone.endsWith(c.rawPhone.slice(-2))).toBe(true);
    }
  });
});

describe('starting a call', () => {
  it('opens the dialer in the dialing state with the web defaults', () => {
    const s = run(createInitialState(), { type: 'startCall', contactId: 'lead-dummy-1', at: AT });
    expect(s.activeCall).toEqual({
      contactId: 'lead-dummy-1',
      name: 'Rahul Sharma',
      maskedPhone: '98******45',
      status: 'dialing',
      duration: 0,
      isMuted: false,
      isSpeaker: true,
      isRecording: false,
      showKeypad: false,
      keypadInput: '',
      disposition: '',
      notes: '',
    });
    expect(s.contacts.find((c) => c.id === 'lead-dummy-1')?.status).toBe('in-call');
    expect(s.selectedId).toBe('lead-dummy-1');
  });

  it('never keeps the raw phone number in the active call', () => {
    const s = run(createInitialState(), { type: 'startCall', contactId: 'lead-dummy-1', at: AT });
    expect(JSON.stringify(s.activeCall)).not.toContain('9820112345');
  });

  it('ignores an unknown lead', () => {
    const before = createInitialState();
    expect(run(before, { type: 'startCall', contactId: 'nope', at: AT })).toBe(before);
  });

  it('does nothing when the lead is already in the call', () => {
    const started = run(createInitialState(), {
      type: 'startCall',
      contactId: 'lead-dummy-1',
      at: AT,
    });
    const again = telecallingReducer(started, {
      type: 'startCall',
      contactId: 'lead-dummy-1',
      at: AT,
    });
    expect(again).toBe(started);
  });

  it('ends the active call first (and logs it) when another lead is called', () => {
    const s = run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-1', at: AT },
      { type: 'connect' },
      { type: 'tick' },
      { type: 'tick' },
      { type: 'startCall', contactId: 'lead-dummy-3', at: AT },
    );
    expect(s.activeCall?.contactId).toBe('lead-dummy-3');
    expect(s.selectedId).toBe('lead-dummy-3');

    const first = s.contacts.find((c) => c.id === 'lead-dummy-1');
    expect(first).toMatchObject({ status: 'completed', callDuration: 2, disposition: 'Completed' });
    expect(s.callLogs['lead-dummy-1']).toEqual([
      {
        id: expect.any(String),
        timestamp: AT_TEXT,
        at: AT.toISOString(),
        duration: 2,
        disposition: 'Completed',
        notes: '',
      },
    ]);
    // Exactly one lead is in a call: no lead is left stuck "in-call" (a web quirk).
    expect(s.contacts.filter((c) => c.status === 'in-call').map((c) => c.id)).toEqual([
      'lead-dummy-3',
    ]);
  });
});

describe('connecting and the timer', () => {
  const dialing = () =>
    run(createInitialState(), { type: 'startCall', contactId: 'lead-dummy-1', at: AT });

  it('does not count time while dialing', () => {
    const s = run(dialing(), { type: 'tick' }, { type: 'tick' });
    expect(s.activeCall).toMatchObject({ status: 'dialing', duration: 0 });
  });

  it('connects, then counts one second per tick', () => {
    const s = run(
      dialing(),
      { type: 'connect' },
      { type: 'tick' },
      { type: 'tick' },
      { type: 'tick' },
    );
    expect(s.activeCall).toMatchObject({ status: 'connected', duration: 3 });
  });

  it('ignores connect and tick when there is no call', () => {
    const idle = createInitialState();
    expect(telecallingReducer(idle, { type: 'connect' })).toBe(idle);
    expect(telecallingReducer(idle, { type: 'tick' })).toBe(idle);
  });

  it('does not reconnect a connected call', () => {
    const connected = run(dialing(), { type: 'connect' });
    expect(telecallingReducer(connected, { type: 'connect' })).toBe(connected);
  });
});

describe('dialer controls', () => {
  const live = () =>
    run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-1', at: AT },
      { type: 'connect' },
    );

  it('toggles speaker (on by default), mute, record and keypad independently', () => {
    let s = live();
    s = run(s, { type: 'toggle', key: 'isSpeaker' });
    expect(s.activeCall?.isSpeaker).toBe(false);
    s = run(s, { type: 'toggle', key: 'isMuted' }, { type: 'toggle', key: 'isRecording' });
    expect(s.activeCall).toMatchObject({ isMuted: true, isRecording: true, showKeypad: false });
    s = run(s, { type: 'toggle', key: 'showKeypad' });
    expect(s.activeCall?.showKeypad).toBe(true);
    s = run(s, { type: 'toggle', key: 'isMuted' });
    expect(s.activeCall?.isMuted).toBe(false);
  });

  it('allows one disposition at a time', () => {
    const s = run(
      live(),
      { type: 'setDisposition', value: 'Busy' },
      { type: 'setDisposition', value: 'RNR' },
    );
    expect(s.activeCall?.disposition).toBe('RNR');
  });

  it('appends keypad presses', () => {
    const s = run(
      live(),
      { type: 'pressKey', key: '1' },
      { type: 'pressKey', key: '*' },
      { type: 'pressKey', key: '#' },
    );
    expect(s.activeCall?.keypadInput).toBe('1*#');
  });

  it('ignores controls when there is no call', () => {
    const idle = createInitialState();
    for (const action of [
      { type: 'toggle', key: 'isMuted' },
      { type: 'setDisposition', value: 'Busy' },
      { type: 'pressKey', key: '5' },
    ] as const) {
      expect(telecallingReducer(idle, action)).toBe(idle);
    }
  });
});

describe('ending a call', () => {
  it('completes the lead, logs it with the web timestamp, closes the dialer and selects the lead', () => {
    const s = run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-1', at: AT },
      { type: 'connect' },
      { type: 'tick' },
      { type: 'tick' },
      { type: 'tick' },
      { type: 'setDisposition', value: 'Interested' },
      { type: 'endCall', at: AT },
    );
    expect(s.activeCall).toBeNull();
    expect(s.selectedId).toBe('lead-dummy-1');
    expect(s.contacts.find((c) => c.id === 'lead-dummy-1')).toMatchObject({
      status: 'completed',
      callDuration: 3,
      disposition: 'Interested',
    });
    expect(s.callLogs['lead-dummy-1']).toEqual([
      {
        id: expect.any(String),
        timestamp: AT_TEXT,
        at: AT.toISOString(),
        duration: 3,
        disposition: 'Interested',
        notes: '',
      },
    ]);
  });

  it('defaults the disposition to "Completed"', () => {
    const s = run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-3', at: AT },
      { type: 'endCall', at: AT },
    );
    expect(s.contacts.find((c) => c.id === 'lead-dummy-3')?.disposition).toBe('Completed');
    expect(s.callLogs['lead-dummy-3']?.[0]?.disposition).toBe('Completed');
  });

  it('puts the newest log first and gives every log a unique id', () => {
    const at2 = new Date(2026, 0, 4, 10, 31);
    const s = run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-2', at: AT },
      { type: 'endCall', at: AT },
      { type: 'startCall', contactId: 'lead-dummy-2', at: at2 },
      { type: 'endCall', at: at2 },
    );
    const logs = s.callLogs['lead-dummy-2']!;
    expect(logs.map((l) => l.timestamp)).toEqual(['04 Jan 2026, 10:31 AM', AT_TEXT, 'Earlier']);
    expect(new Set(logs.map((l) => l.id)).size).toBe(3);
  });

  it('does nothing when there is no call', () => {
    const idle = createInitialState();
    expect(telecallingReducer(idle, { type: 'endCall', at: AT })).toBe(idle);
  });
});

describe('selection', () => {
  it('selects a lead', () => {
    expect(
      run(createInitialState(), { type: 'select', contactId: 'lead-dummy-4' }).selectedId,
    ).toBe('lead-dummy-4');
  });
});

describe('uploading leads', () => {
  const uploaded: LeadContact[] = [
    {
      id: 'u1',
      name: 'Test A',
      rawPhone: '9000000001',
      maskedPhone: '90******01',
      status: 'pending',
    },
    {
      id: 'u2',
      name: 'Test B',
      rawPhone: '9000000002',
      maskedPhone: '90******02',
      status: 'pending',
    },
  ];

  it('ADDS the uploaded leads: existing contacts, logs, selection and the live call are kept', () => {
    const before = run(
      createInitialState(),
      { type: 'startCall', contactId: 'lead-dummy-1', at: AT },
      { type: 'uploadFailed', message: 'old error' },
    );
    const s = run(before, { type: 'loadLeads', contacts: uploaded, fileName: 'leads.csv' });
    // Each uploaded lead takes the next place at the end of the queue.
    expect(s.contacts.slice(0, before.contacts.length)).toEqual(before.contacts);
    expect(s.contacts.slice(before.contacts.length)).toEqual(
      uploaded.map((u, i) => ({ ...u, sort: expect.any(Number) as unknown as number })),
    );
    expect(s.contacts.at(-1)!.sort).toBeGreaterThan(s.contacts.at(-2)!.sort!);
    expect(s.contacts).toHaveLength(createInitialState().contacts.length + 2);
    expect(s.callLogs).toEqual(before.callLogs);
    expect(s.activeCall).toEqual(before.activeCall);
    expect(s.selectedId).toBe(before.selectedId);
    expect(s.uploadedFileName).toBe('leads.csv');
    expect(s.uploadError).toBeNull();
    expect(s.uploadSuccess).toBe('Successfully loaded 2 contacts from "leads.csv"!');
  });

  it('keeps adding on a second upload', () => {
    const s = run(
      createInitialState(),
      { type: 'loadLeads', contacts: uploaded, fileName: 'a.csv' },
      { type: 'loadLeads', contacts: [{ ...uploaded[0]!, id: 'u3' }], fileName: 'b.csv' },
    );
    expect(s.contacts.map((c) => c.id).slice(-3)).toEqual(['u1', 'u2', 'u3']);
  });

  it('shows an error without touching the queue and clears a previous success', () => {
    const loaded = run(createInitialState(), {
      type: 'loadLeads',
      contacts: uploaded,
      fileName: 'leads.csv',
    });
    const failed = run(loaded, { type: 'uploadFailed', message: 'Bad file' });
    expect(failed.contacts).toEqual(loaded.contacts);
    expect(failed.uploadError).toBe('Bad file');
    expect(failed.uploadSuccess).toBeNull();
  });

  it('restores the seed data, logs and banners on reset', () => {
    const s = run(
      createInitialState(),
      { type: 'loadLeads', contacts: uploaded, fileName: 'leads.csv' },
      { type: 'resetLeads' },
    );
    expect(s).toEqual(createInitialState());
    expect(Object.keys(s.callLogs)).toHaveLength(2);
  });
});

describe('test data hygiene', () => {
  it('uses only fictitious seed data', () => {
    expect(lead('lead-dummy-1').name).toBe('Rahul Sharma');
  });
});
