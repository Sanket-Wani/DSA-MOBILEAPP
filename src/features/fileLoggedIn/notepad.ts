/**
 * Data and status rules of the "Log in" note (Documents, Login, PD, Legal, Valuation, Sanction).
 *
 * In DSA-Web this data lives only in React state: nothing is sent to or stored by the backend.
 * The mobile app mirrors that, so it is kept in memory per file for the session. Everything here
 * is pure so the status colours are unit-testable. These are the web's UI-only derivations over
 * tick boxes, not business calculations.
 */

import { parseDateInput, todayIso } from '@/lib/dateInput';

export { parseDateInput, todayIso };

export const LOGIN_STAGES = ['Documents', 'Login', 'PD', 'Legal', 'Valuation', 'Sanction'] as const;
export type LoginStage = (typeof LOGIN_STAGES)[number];

/** Stages whose panel holds queries and a Completed checkbox. */
export const QUERY_STAGES = ['PD', 'Legal', 'Valuation'] as const;
export type QueryStage = (typeof QUERY_STAGES)[number];

/** Keys of the query bucket: the stages plus the Sanction "Final" amount. */
export type QueryKey = QueryStage | 'Login' | 'Sanction' | 'Final';

export const PERSON_DOCS = ['Aadhar Card', 'PAN Card', 'GSTN'] as const;
export const LOAN_DOCS = [
  'Bank Statement (last 6 months)',
  'Income Tax Returns (last 2 years)',
  'Property Title Deed',
  'Salary Slips / Business Proof',
] as const;

export type QueryItem = { text: string; done: boolean; docNeeded?: boolean };
export type StageQueryData = { items: QueryItem[]; completed: boolean; amount?: string };
export const EMPTY_QUERIES: StageQueryData = { items: [], completed: false };

export type PersonDocs = { id: number; name: string; docs: boolean[] };
export type DocCollectionData = { people: PersonDocs[]; nextId: number; loan: boolean[] };

export const newPerson = (id: number): PersonDocs => ({
  id,
  name: '',
  docs: PERSON_DOCS.map(() => false),
});
export const EMPTY_DOCS: DocCollectionData = {
  people: [newPerson(1)],
  nextId: 2,
  loan: LOAN_DOCS.map(() => false),
};

/**
 * The Sanction "Status" table (live web): which status is selected, the reason typed for a lost /
 * on-hold status, and the name of the letter chosen for In-Principle / Final Sanction.
 */
export type SanctionStatusData = {
  selected: string;
  reasons: Record<string, string>;
  files: Record<string, string>;
};
export const EMPTY_SANCTION_STATUS: SanctionStatusData = { selected: '', reasons: {}, files: {} };

/** Rows of the Sanction status table, in the web's order. `upload`: has a letter to upload. */
export const SANCTION_STATUSES = [
  { id: 'in-principle', label: 'In-Principle Sanction', upload: true },
  { id: 'final', label: 'Final Sanction', upload: true },
  { id: 'lost-bank', label: 'Lost - Bank rejected', upload: false },
  { id: 'lost-client', label: 'Lost - Client cancelled', upload: false },
  { id: 'lost-dropped', label: 'Lost - Dropped', upload: false },
  { id: 'on-hold', label: 'On hold', upload: false },
] as const;

export type DisbEntry = { id: string; date: string; amount: number };
/** Disbursement note data. `locked` is set by the first saved entry: the final sanction amount can then never change. */
export type DisbData = { locked: boolean; entries: DisbEntry[] };
export const EMPTY_DISB: DisbData = { locked: false, entries: [] };

export type NoteData = {
  queries: Partial<Record<QueryKey, StageQueryData>>;
  docs: DocCollectionData;
  disb: DisbData;
  activeStage: LoginStage;
  sanctionStatus: SanctionStatusData;
};
export const EMPTY_NOTE: NoteData = {
  queries: {},
  docs: EMPTY_DOCS,
  disb: EMPTY_DISB,
  activeStage: 'Documents',
  sanctionStatus: EMPTY_SANCTION_STATUS,
};

/** Largest amount the web accepts in a sanction field (10,00,00,000). */
export const MAX_SANCTION = 10_00_00_000;

/** "Document needed?" default, and the role label of person column `n` (0 = Borrower). */
export const roleLabel = (n: number) => (n === 0 ? 'Borrower' : `Co-borrower ${n}`);

/**
 * Indian grouping (last three digits, then pairs) done by hand: the phone's JS engine may not
 * ship the en-IN locale, in which case toLocaleString would not put the commas where they belong.
 */
export function groupIndian(digits: string): string {
  const d = digits.replace(/^0+(?=\d)/, '');
  if (d.length <= 3) return d;
  return `${d.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${d.slice(-3)}`;
}

/** Indian digit grouping while typing: "1000000" -> "10,00,000"; keeps up to 2 decimals. */
export function formatTyped(raw: string): string {
  const t = raw.replace(/[^\d.]/g, '');
  const [int, ...rest] = t.split('.');
  const intFmt = groupIndian(int ?? '');
  return rest.length ? `${intFmt || '0'}.${rest.join('').slice(0, 2)}` : intFmt;
}

export const parseAmount = (value?: string): number => {
  const n = parseFloat((value ?? '').replace(/,/g, ''));
  return Number.isNaN(n) ? 0 : n;
};

/** Whether a typed amount is acceptable (the web silently ignores keystrokes above the cap). */
export const withinSanctionCap = (formatted: string) => parseAmount(formatted) <= MAX_SANCTION;

export type StageStatus = 'none' | 'progress' | 'done';

/** Completed ticked (or an amount entered) -> done, otherwise queries -> progress, nothing -> none. */
export const queryStageStatus = (d: StageQueryData): StageStatus =>
  d.completed || parseAmount(d.amount) > 0 ? 'done' : d.items.length ? 'progress' : 'none';

const queriesOf = (note: NoteData, key: QueryKey): StageQueryData =>
  note.queries[key] ?? EMPTY_QUERIES;

/** Raw status of one title (web `rawStageStatus`). */
export function rawStageStatus(note: NoteData, stage: LoginStage): StageStatus {
  if (stage === 'Sanction') {
    // Live web: done as soon as the Final sanction amount is entered; In-principle (amount,
    // Completed, or its status picked), a query or any status picked is progress.
    const inPrinciple = queriesOf(note, 'Sanction');
    const picked = note.sanctionStatus.selected;
    const hasIn =
      parseAmount(inPrinciple.amount) > 0 ||
      inPrinciple.completed ||
      picked === 'in-principle' ||
      picked === 'final';
    if (parseAmount(queriesOf(note, 'Final').amount) > 0) return 'done';
    return inPrinciple.items.length > 0 || hasIn || picked ? 'progress' : 'none';
  }
  if (stage === 'Documents') {
    const boxes = [
      ...note.docs.people.flatMap((p) => p.docs),
      ...note.docs.loan,
      ...[...QUERY_STAGES, 'Sanction' as const].flatMap((k) =>
        queriesOf(note, k).items.map((q) => q.done),
      ),
    ];
    return boxes.length > 0 && boxes.every(Boolean) ? 'done' : 'progress';
  }
  return queryStageStatus(queriesOf(note, stage));
}

/** Titles have two states only: Completed (green) or Incomplete (red). */
export const isStageDone = (note: NoteData, stage: LoginStage): boolean =>
  rawStageStatus(note, stage) === 'done';

/** Log in button: green only when every title is completed. */
export const isLoginComplete = (note: NoteData): boolean =>
  LOGIN_STAGES.every((s) => isStageDone(note, s));

/** Heading of a title's panel. */
export const stageLabel = (stage: LoginStage): string =>
  stage === 'PD' ? 'Personal Discussion' : stage;

// ---- Immutable updates (used by the panels; each returns a new NoteData) ----------------------

export const withQueries = (note: NoteData, key: QueryKey, next: StageQueryData): NoteData => ({
  ...note,
  queries: { ...note.queries, [key]: next },
});

export const withDocs = (note: NoteData, docs: DocCollectionData): NoteData => ({ ...note, docs });

export const addPerson = (docs: DocCollectionData): DocCollectionData => ({
  ...docs,
  people: [...docs.people, newPerson(docs.nextId)],
  nextId: docs.nextId + 1,
});
export const removePerson = (docs: DocCollectionData, id: number): DocCollectionData => ({
  ...docs,
  people: docs.people.filter((p) => p.id !== id),
});
export const renamePerson = (
  docs: DocCollectionData,
  id: number,
  name: string,
): DocCollectionData => ({
  ...docs,
  people: docs.people.map((p) => (p.id === id ? { ...p, name } : p)),
});
export const setPersonDoc = (
  docs: DocCollectionData,
  id: number,
  index: number,
  value: boolean,
): DocCollectionData => ({
  ...docs,
  people: docs.people.map((p) =>
    p.id === id ? { ...p, docs: p.docs.map((d, k) => (k === index ? value : d)) } : p,
  ),
});
export const setLoanDoc = (
  docs: DocCollectionData,
  index: number,
  value: boolean,
): DocCollectionData => ({ ...docs, loan: docs.loan.map((d, k) => (k === index ? value : d)) });

/**
 * Ticking a query in the Documents tab: when every query of that stage is ticked "Completed" is
 * ticked too, and unticking any clears it (web behaviour).
 */
export function toggleQueryDone(
  data: StageQueryData,
  index: number,
  done: boolean,
): StageQueryData {
  const items = data.items.map((it, k) => (k === index ? { ...it, done } : it));
  return { ...data, items, completed: items.length > 0 && items.every((it) => it.done) };
}

/** Rows of the Documents tab's read-only query table, in column order. */
export const DOCUMENT_QUERY_COLUMNS: { key: QueryKey; label: string }[] = [
  { key: 'PD', label: 'PD' },
  { key: 'Legal', label: 'Legal' },
  { key: 'Valuation', label: 'Valuation' },
  { key: 'Sanction', label: 'In-principle Sanction' },
];

// ---- Disbursement note (web `DisbursementPad`): UI-only, kept in session memory like the rest ----

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Rupees with Indian digit grouping, up to 2 decimals (the web's `money`). */
export const money = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

/** The Final sanction amount entered in the Sanction tab; it is the disbursement note's total. */
export const sanctionOf = (note: NoteData): number | null => {
  const n = parseAmount(note.queries.Final?.amount);
  return n > 0 ? n : null;
};

export const disbTotal = (note: NoteData): number =>
  round2(note.disb.entries.reduce((sum, e) => sum + e.amount, 0));

export const disbRemaining = (note: NoteData): number => {
  const sanction = sanctionOf(note);
  return sanction == null ? 0 : round2(sanction - disbTotal(note));
};

/**
 * Disbursement button: disabled until a final sanction amount exists, red while an amount is
 * still left to disburse, green when it is fully disbursed.
 */
export type DisbStatus = 'disabled' | 'pending' | 'done';
export const disbStatus = (note: NoteData): DisbStatus =>
  sanctionOf(note) == null ? 'disabled' : disbRemaining(note) <= 0.005 ? 'done' : 'pending';

/** Amount typed in an entry row: digits with an optional decimal part, otherwise NaN. */
export const parseEntryAmount = (text: string): number => {
  const t = text.replace(/,/g, '').trim();
  return !t || !/^\d*\.?\d+$/.test(t) ? NaN : parseFloat(t);
};

/** The disbursement chart: how much of the final sanction amount has been disbursed (web `rr`). */
export type DisbChart = {
  status: 'Not Disbursed' | 'Partially Disbursed' | 'Fully Disbursed';
  /** 0 to 1. */
  ratio: number;
};
export function disbChart(note: NoteData): DisbChart {
  const sanction = sanctionOf(note) ?? 0;
  const total = disbTotal(note);
  if (sanction <= 0 || total <= 0) return { status: 'Not Disbursed', ratio: 0 };
  if (total >= sanction) return { status: 'Fully Disbursed', ratio: 1 };
  return { status: 'Partially Disbursed', ratio: total / sanction };
}

export type EntryCheck =
  { kind: 'incomplete' } | { kind: 'error'; message: string } | { kind: 'ok'; amount: number };

/**
 * Whether the date and amount typed in an entry row can be saved. The amount may not exceed what
 * is left of the sanction (plus the entry's own previous amount when it is being edited).
 */
export function checkEntry(
  note: NoteData,
  editingId: string,
  date: string | null,
  amountText: string,
): EntryCheck {
  if (!date) return { kind: 'error', message: 'Date is required.' };
  const amount = parseEntryAmount(amountText);
  if (!(amount > 0)) return { kind: 'incomplete' };
  const previous = note.disb.entries.find((e) => e.id === editingId)?.amount ?? 0;
  const available = round2(disbRemaining(note) + previous);
  if (round2(amount) > available) {
    return { kind: 'error', message: `Only ${money(available)} is left` };
  }
  return { kind: 'ok', amount: round2(amount) };
}

/** Adds (`editingId` 'new') or updates an entry and locks the sanction amount. Returns the entry id. */
export function saveEntry(
  note: NoteData,
  editingId: string,
  date: string,
  amount: number,
  newId: string = `d${Date.now()}`,
): { note: NoteData; id: string } {
  if (editingId === 'new') {
    const entries = [...note.disb.entries, { id: newId, date, amount }];
    return { note: { ...note, disb: { locked: true, entries } }, id: newId };
  }
  const entries = note.disb.entries.map((e) => (e.id === editingId ? { ...e, date, amount } : e));
  return { note: { ...note, disb: { locked: true, entries } }, id: editingId };
}

export const removeEntry = (note: NoteData, id: string): NoteData => ({
  ...note,
  disb: { ...note.disb, entries: note.disb.entries.filter((e) => e.id !== id) },
});
