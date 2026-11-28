import {
  applyServer,
  changedEntries,
  entryJson,
  noteEntries,
  stable,
} from '@/features/fileLoggedIn/noteSync';
import { EMPTY_NOTE, saveEntry, withQueries, type NoteData } from '@/features/fileLoggedIn/notepad';

// What the deployed web stores for a file (shape taken from its /api/file-notes).
const server = {
  disbursement: {
    sanction: 100000000,
    locked: true,
    entries: [{ id: 'd1', date: '2026-11-28', amount: 50000000 }],
  },
  documents: {
    people: [{ id: 1, name: 'Index 2', docs: [true, true, true] }],
    nextId: 3,
    loan: [true, true, true, true],
  },
  'queries:Final': { items: [], completed: false, amount: '10,00,00,000' },
  'queries:PD': { items: [{ text: 'Busy', done: false, docNeeded: true }], completed: false },
  sanction: { selected: 'final', reasons: {}, files: { final: 'letter.pdf' } },
};

describe('stable', () => {
  it('ignores key order', () => {
    expect(stable({ a: 1, b: { d: 1, c: 2 } })).toBe(stable({ b: { c: 2, d: 1 }, a: 1 }));
  });
});

describe('applyServer', () => {
  it('writes every server value onto an empty note', () => {
    const { note } = applyServer(EMPTY_NOTE, server, undefined);
    expect(note.docs.people[0]).toMatchObject({ name: 'Index 2', docs: [true, true, true] });
    expect(note.queries.Final?.amount).toBe('10,00,00,000');
    expect(note.queries.PD?.items[0]?.text).toBe('Busy');
    expect(note.disb).toEqual({
      locked: true,
      entries: [{ id: 'd1', date: '2026-11-28', amount: 50000000 }],
    });
    expect(note.sanctionStatus.selected).toBe('final');
    expect(note.activeStage).toBe(EMPTY_NOTE.activeStage); // screen state is untouched
  });

  it('takes the total from the stored disbursement when there is no Final amount', () => {
    const { note } = applyServer(EMPTY_NOTE, { disbursement: server.disbursement }, undefined);
    expect(note.queries.Final?.amount).toBe('10,00,00,000');
  });

  it('ignores values that do not have the expected shape', () => {
    const { note } = applyServer(
      EMPTY_NOTE,
      { documents: { people: 'x' }, 'queries:PD': 5 },
      undefined,
    );
    expect(note.docs).toEqual(EMPTY_NOTE.docs);
    expect(note.queries.PD).toBeUndefined();
  });

  it('marks what it applied as synced, so nothing is saved back', () => {
    const { note, synced } = applyServer(EMPTY_NOTE, server, undefined);
    expect(changedEntries(note, synced)).toEqual([]);
  });

  it('treats keys the server lacks as synced defaults (an untouched file saves nothing)', () => {
    const { note, synced } = applyServer(EMPTY_NOTE, {}, undefined);
    expect(changedEntries(note, synced)).toEqual([]);
  });

  it('keeps a local change that is not saved yet, and takes the rest from the server', () => {
    const first = applyServer(EMPTY_NOTE, server, undefined);
    const edited: NoteData = withQueries(first.note, 'PD', { items: [], completed: true });
    const next = applyServer(
      edited,
      { ...server, 'queries:Final': { items: [], completed: false, amount: '5,000' } },
      first.synced,
    );
    expect(next.note.queries.PD?.completed).toBe(true); // local edit kept
    expect(next.note.queries.Final?.amount).toBe('5,000'); // server change taken
    expect(changedEntries(next.note, next.synced).map((e) => e.key)).toEqual(['queries:PD']);
  });
});

describe('noteEntries / changedEntries', () => {
  it('writes the total beside the entries, as the web does', () => {
    const note = saveEntry(
      withQueries(EMPTY_NOTE, 'Final', { items: [], completed: false, amount: '1,000' }),
      'new',
      '2026-11-28',
      400,
    ).note;
    expect(noteEntries(note).disbursement).toEqual({
      sanction: 1000,
      locked: true,
      entries: [{ id: expect.any(String), date: '2026-11-28', amount: 400 }],
    });
  });

  it('lists only what changed since the last sync', () => {
    const synced = entryJson(EMPTY_NOTE);
    const edited = withQueries(EMPTY_NOTE, 'Legal', { items: [], completed: true });
    expect(changedEntries(edited, synced).map((e) => e.key)).toEqual(['queries:Legal']);
  });
});
