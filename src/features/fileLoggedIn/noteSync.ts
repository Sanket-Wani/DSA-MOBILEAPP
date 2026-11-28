import {
  DisbursementSchema,
  DocCollectionSchema,
  SanctionStatusSchema,
  StageQueryDataSchema,
} from '@/api/fileNotes';

import { formatTyped, sanctionOf, type NoteData, type QueryKey } from './notepad';

/**
 * Mapping between a file's notepad (`NoteData`) and the server's file notes (one JSON value per
 * key, see `src/api/fileNotes.ts`). Pure, so it is unit-tested. `activeStage` is screen state and
 * is never synced.
 */

const QUERY_PREFIX = 'queries:';

/** JSON with sorted keys, so two equal values compare equal whatever their key order. */
export function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** The note as the server stores it: key -> value. */
export function noteEntries(note: NoteData): Record<string, unknown> {
  const entries: Record<string, unknown> = {
    documents: note.docs,
    // The web stores the total (the Final sanction amount) beside the entries.
    disbursement: { sanction: sanctionOf(note), ...note.disb },
    sanction: note.sanctionStatus,
  };
  for (const [key, value] of Object.entries(note.queries)) entries[`${QUERY_PREFIX}${key}`] = value;
  return entries;
}

/** Each entry as a comparable string. */
export const entryJson = (note: NoteData): Record<string, string> =>
  Object.fromEntries(Object.entries(noteEntries(note)).map(([k, v]) => [k, stable(v)]));

/** One server value written onto a note. A value that does not fit the expected shape is ignored. */
function withEntry(note: NoteData, key: string, value: unknown): NoteData {
  if (key === 'documents') {
    const parsed = DocCollectionSchema.safeParse(value);
    return parsed.success ? { ...note, docs: parsed.data } : note;
  }
  if (key === 'disbursement') {
    const parsed = DisbursementSchema.safeParse(value);
    if (!parsed.success) return note;
    const { locked, entries, sanction } = parsed.data;
    let next: NoteData = { ...note, disb: { locked, entries } };
    // The total is the Final sanction amount; take it from the stored total if that is missing.
    if (sanctionOf(next) == null && sanction != null && sanction > 0) {
      next = {
        ...next,
        queries: {
          ...next.queries,
          Final: {
            ...(next.queries.Final ?? { items: [], completed: false }),
            amount: formatTyped(String(sanction)),
          },
        },
      };
    }
    return next;
  }
  if (key === 'sanction') {
    const parsed = SanctionStatusSchema.safeParse(value);
    return parsed.success ? { ...note, sanctionStatus: parsed.data } : note;
  }
  if (key.startsWith(QUERY_PREFIX)) {
    const parsed = StageQueryDataSchema.safeParse(value);
    return parsed.success
      ? {
          ...note,
          queries: { ...note.queries, [key.slice(QUERY_PREFIX.length) as QueryKey]: parsed.data },
        }
      : note;
  }
  return note;
}

/**
 * Brings the server's notes of one file into the local note. A key the user has changed here and
 * not yet saved (its local value differs from what was last synced) is kept; every other key
 * takes the server's value. `synced` is what the server is known to hold (key -> json); the
 * returned `synced` is updated for every key that was taken from the server.
 */
export function applyServer(
  local: NoteData,
  server: Record<string, unknown>,
  synced: Record<string, string> | undefined,
): { note: NoteData; synced: Record<string, string> } {
  const localJson = entryJson(local);
  let note = local;
  // Queries first, so a stored disbursement total can fill in a missing Final amount.
  const isQuery = (k: string) => Number(k.startsWith(QUERY_PREFIX));
  const keys = Object.keys(server).sort((a, b) => isQuery(b) - isQuery(a));
  const taken: string[] = [];
  for (const key of keys) {
    const pending = synced?.[key] !== undefined && localJson[key] !== synced[key];
    if (pending) continue;
    note = withEntry(note, key, server[key]);
    taken.push(key);
  }
  // What the server now holds, as our own normalised json. Keys the server lacks are the local
  // defaults: they count as synced, so only a real edit is ever saved.
  const after = entryJson(note);
  const nextSynced: Record<string, string> = { ...(synced ?? {}) };
  for (const [key, json] of Object.entries(after)) {
    if (!(key in nextSynced) || taken.includes(key)) nextSynced[key] = json;
  }
  return { note, synced: nextSynced };
}

/** The entries whose local value differs from what was last synced: what must be saved. */
export function changedEntries(
  note: NoteData,
  synced: Record<string, string>,
): { key: string; value: unknown; json: string }[] {
  const entries = noteEntries(note);
  return Object.entries(entries)
    .map(([key, value]) => ({ key, value, json: stable(value) }))
    .filter((e) => synced[e.key] !== e.json);
}
