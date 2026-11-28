import {
  EMPTY_NOTE,
  checkEntry,
  disbChart,
  disbRemaining,
  disbStatus,
  disbTotal,
  money,
  parseDateInput,
  parseEntryAmount,
  removeEntry,
  sanctionOf,
  saveEntry,
  todayIso,
  LOGIN_STAGES,
  addPerson,
  formatTyped,
  isLoginComplete,
  isStageDone,
  newPerson,
  parseAmount,
  queryStageStatus,
  rawStageStatus,
  removePerson,
  renamePerson,
  roleLabel,
  setLoanDoc,
  setPersonDoc,
  toggleQueryDone,
  withDocs,
  withQueries,
  withinSanctionCap,
  type NoteData,
} from '@/features/fileLoggedIn/notepad';

const q = (done = false) => ({ text: 'Need PAN', done });

describe('amount helpers', () => {
  it('groups digits the Indian way while typing', () => {
    expect(formatTyped('1000000')).toBe('10,00,000');
    expect(formatTyped('1,23,456.789')).toBe('1,23,456.78');
    expect(formatTyped('abc')).toBe('');
    expect(formatTyped('.5')).toBe('0.5');
    expect(formatTyped('12.')).toBe('12.');
  });

  it('parses and caps amounts', () => {
    expect(parseAmount('10,00,000')).toBe(1_000_000);
    expect(parseAmount(undefined)).toBe(0);
    expect(parseAmount('x')).toBe(0);
    expect(withinSanctionCap('10,00,00,000')).toBe(true);
    expect(withinSanctionCap('10,00,00,001')).toBe(false);
  });
});

describe('queryStageStatus (PD / Legal / Valuation / Login)', () => {
  it('is none, progress or done', () => {
    expect(queryStageStatus({ items: [], completed: false })).toBe('none');
    expect(queryStageStatus({ items: [q()], completed: false })).toBe('progress');
    expect(queryStageStatus({ items: [q()], completed: true })).toBe('done');
    expect(queryStageStatus({ items: [], completed: false, amount: '5,000' })).toBe('done');
  });
});

describe('Sanction status', () => {
  const note = (inP: object, fin?: string): NoteData =>
    withQueries(
      withQueries(EMPTY_NOTE, 'Sanction', { items: [], completed: false, ...inP }),
      'Final',
      { items: [], completed: false, ...(fin ? { amount: fin } : {}) },
    );

  it('is done as soon as the Final sanction amount is entered (live web)', () => {
    expect(rawStageStatus(note({}, '2,000'), 'Sanction')).toBe('done');
    expect(rawStageStatus(note({ amount: '1,000' }, '2,000'), 'Sanction')).toBe('done');
  });
  it('is progress with an in-principle amount, a query, or a status picked', () => {
    expect(rawStageStatus(note({ amount: '1,000' }), 'Sanction')).toBe('progress');
    expect(rawStageStatus(note({ items: [q()] }), 'Sanction')).toBe('progress');
    const picked = (id: string): NoteData => ({
      ...EMPTY_NOTE,
      sanctionStatus: { ...EMPTY_NOTE.sanctionStatus, selected: id },
    });
    expect(rawStageStatus(picked('in-principle'), 'Sanction')).toBe('progress');
    expect(rawStageStatus(picked('lost-dropped'), 'Sanction')).toBe('progress');
  });
  it('is none with nothing', () => {
    expect(rawStageStatus(EMPTY_NOTE, 'Sanction')).toBe('none');
  });
});

describe('Documents status', () => {
  const allTicked = withDocs(EMPTY_NOTE, {
    people: [{ ...newPerson(1), docs: [true, true, true] }],
    nextId: 2,
    loan: [true, true, true, true],
  });

  it('is incomplete while any box is unticked', () => {
    expect(isStageDone(EMPTY_NOTE, 'Documents')).toBe(false);
  });
  it('is complete when every box is ticked', () => {
    expect(isStageDone(allTicked, 'Documents')).toBe(true);
  });
  it('counts query boxes and a new co-borrower', () => {
    expect(
      isStageDone(
        withQueries(allTicked, 'PD', { items: [q(false)], completed: false }),
        'Documents',
      ),
    ).toBe(false);
    expect(
      isStageDone(withQueries(allTicked, 'PD', { items: [q(true)], completed: true }), 'Documents'),
    ).toBe(true);
    expect(isStageDone(withDocs(allTicked, addPerson(allTicked.docs)), 'Documents')).toBe(false);
  });
});

describe('Log in button', () => {
  it('is complete only when all six titles are done', () => {
    let note = withDocs(EMPTY_NOTE, {
      people: [{ ...newPerson(1), docs: [true, true, true] }],
      nextId: 2,
      loan: [true, true, true, true],
    });
    for (const s of ['Login', 'PD', 'Legal', 'Valuation'] as const) {
      expect(isLoginComplete(note)).toBe(false);
      note = withQueries(note, s, { items: [], completed: true });
    }
    expect(isLoginComplete(note)).toBe(false);
    note = withQueries(note, 'Sanction', { items: [], completed: true });
    note = withQueries(note, 'Final', { items: [], completed: false, amount: '1,000' });
    expect(LOGIN_STAGES.every((s) => isStageDone(note, s))).toBe(true);
    expect(isLoginComplete(note)).toBe(true);
  });
  it('starts incomplete', () => {
    expect(isLoginComplete(EMPTY_NOTE)).toBe(false);
  });
});

describe('document reducers', () => {
  const docs = EMPTY_NOTE.docs;
  it('adds and removes co-borrowers with fresh ids', () => {
    const two = addPerson(docs);
    expect(two.people.map((p) => p.id)).toEqual([1, 2]);
    expect(two.nextId).toBe(3);
    const back = removePerson(two, 2);
    expect(back.people.map((p) => p.id)).toEqual([1]);
    expect(addPerson(back).people.map((p) => p.id)).toEqual([1, 3]);
  });
  it('labels columns Borrower then Co-borrower n', () => {
    expect([0, 1, 2].map(roleLabel)).toEqual(['Borrower', 'Co-borrower 1', 'Co-borrower 2']);
  });
  it('renames, ticks a person document and a product document', () => {
    expect(renamePerson(docs, 1, 'Asha').people[0]?.name).toBe('Asha');
    expect(setPersonDoc(docs, 1, 1, true).people[0]?.docs).toEqual([false, true, false]);
    expect(setLoanDoc(docs, 3, true).loan).toEqual([false, false, false, true]);
  });
  it('does not mutate its input', () => {
    setPersonDoc(docs, 1, 0, true);
    expect(docs.people[0]?.docs).toEqual([false, false, false]);
  });
});

describe('toggleQueryDone', () => {
  it('ticks Completed with the last open query and clears it when one is unticked', () => {
    const data = { items: [q(false), q(false)], completed: false };
    const one = toggleQueryDone(data, 0, true);
    expect(one.completed).toBe(false);
    const both = toggleQueryDone(one, 1, true);
    expect(both.completed).toBe(true);
    expect(toggleQueryDone(both, 0, false).completed).toBe(false);
  });
});

describe('disbursement note rules', () => {
  const withFinal = (amount: string): NoteData =>
    withQueries(EMPTY_NOTE, 'Final', { items: [], completed: false, amount });

  it('takes its total from the Final sanction amount', () => {
    expect(sanctionOf(EMPTY_NOTE)).toBeNull();
    expect(sanctionOf(withFinal('50,000'))).toBe(50_000);
    expect(sanctionOf(withFinal('0'))).toBeNull();
  });

  it('is disabled without a sanction, red while an amount is left, green when fully disbursed', () => {
    expect(disbStatus(EMPTY_NOTE)).toBe('disabled');
    const note = withFinal('50,000');
    expect(disbStatus(note)).toBe('pending');
    const part = saveEntry(note, 'new', '2026-11-27', 20_000, 'a').note;
    expect(disbStatus(part)).toBe('pending');
    expect(disbRemaining(part)).toBe(30_000);
    const full = saveEntry(part, 'new', '2026-11-28', 30_000, 'b').note;
    expect(disbRemaining(full)).toBe(0);
    expect(disbTotal(full)).toBe(50_000);
    expect(disbStatus(full)).toBe('done');
  });

  it('locks the sanction after the first entry; deleting does not unlock', () => {
    const saved = saveEntry(withFinal('1,000'), 'new', '2026-11-27', 500, 'a').note;
    expect(saved.disb.locked).toBe(true);
    expect(removeEntry(saved, 'a').disb).toEqual({ locked: true, entries: [] });
  });

  it('validates an entry: date required, amount optional until typed, never above what is left', () => {
    const note = saveEntry(withFinal('1,000'), 'new', '2026-11-27', 600, 'a').note;
    expect(checkEntry(note, 'new', null, '100')).toEqual({
      kind: 'error',
      message: 'Date is required.',
    });
    expect(checkEntry(note, 'new', '2026-11-27', '')).toEqual({ kind: 'incomplete' });
    expect(checkEntry(note, 'new', '2026-11-27', 'abc')).toEqual({ kind: 'incomplete' });
    expect(checkEntry(note, 'new', '2026-11-27', '401')).toEqual({
      kind: 'error',
      message: 'Only 400 is left',
    });
    expect(checkEntry(note, 'new', '2026-11-27', '400')).toEqual({ kind: 'ok', amount: 400 });
    // editing the 600 entry may use its own 600 again
    expect(checkEntry(note, 'a', '2026-11-27', '1,000')).toEqual({ kind: 'ok', amount: 1000 });
  });

  it('parses amounts and dates', () => {
    expect(parseEntryAmount('1,23,456.50')).toBe(123456.5);
    expect(Number.isNaN(parseEntryAmount('1.2.3'))).toBe(true);
    expect(parseDateInput('27/11/2026')).toBe('2026-11-27');
    expect(parseDateInput('27 Nov 2026')).toBe('2026-11-27');
    expect(parseDateInput('2026-11-27')).toBe('2026-11-27');
    expect(parseDateInput('31/02/2026')).toBeNull();
    expect(parseDateInput('nope')).toBeNull();
    expect(todayIso(new Date(2026, 10, 7))).toBe('2026-11-07');
    expect(money(1234567.5)).toBe('12,34,567.5');
  });
});

describe('disbChart (the web chart: Not / Partially / Fully Disbursed)', () => {
  const withSanction = (amount: string) =>
    withQueries(EMPTY_NOTE, 'Final', { items: [], completed: false, amount });

  it('is Not Disbursed with no sanction amount or no entries', () => {
    expect(disbChart(EMPTY_NOTE)).toEqual({ status: 'Not Disbursed', ratio: 0 });
    expect(disbChart(withSanction('1,000'))).toEqual({ status: 'Not Disbursed', ratio: 0 });
  });

  it('is Partially Disbursed with the disbursed share, then Fully Disbursed at 100%', () => {
    const partial = saveEntry(withSanction('1,000'), 'new', '2026-11-28', 250).note;
    expect(disbChart(partial)).toEqual({ status: 'Partially Disbursed', ratio: 0.25 });
    const full = saveEntry(partial, 'new', '2026-11-28', 750).note;
    expect(disbChart(full)).toEqual({ status: 'Fully Disbursed', ratio: 1 });
  });
});
