import { formatDateTime } from '@/lib/format';

import type { LeadWire, LogWire, PushBatch } from '@/api/telecalling';

import { maskPhoneNumber } from './phone';
import type { CallLog, LeadContact } from './types';

/**
 * Pure helpers for keeping the lead queue and call logs in step with the server: converting
 * between the phone's records and the server's, and working out what still has to be sent.
 * Nothing here does I/O.
 */

export type Known = {
  /** What the server is known to hold for each lead (as a comparable string). */
  leads: Map<string, string>;
  /** Ids of the logs the server holds. */
  logs: Set<string>;
  /** The recording the server has tied to a log (log id -> recording id); a log with none is absent. */
  recordings: Map<string, string>;
};

export const emptyKnown = (): Known => ({
  leads: new Map(),
  logs: new Set(),
  recordings: new Map(),
});

/** A lead as the server stores it. A call in progress is sent as it was (never as "in call"). */
export function leadToWire(c: LeadContact): Omit<LeadWire, 'deleted'> {
  return {
    id: c.id,
    name: c.name,
    phone: c.rawPhone,
    status: c.status === 'completed' ? 'completed' : 'pending',
    call_duration: c.callDuration ?? 0,
    disposition: c.disposition ?? '',
    notes: c.notes ?? '',
    sort: c.sort ?? 0,
  };
}

/** A comparable fingerprint of a lead's server fields. */
export const leadKey = (w: Omit<LeadWire, 'deleted'>): string =>
  JSON.stringify([w.name, w.phone, w.status, w.call_duration, w.disposition, w.notes, w.sort]);

export function leadFromWire(w: LeadWire): LeadContact {
  const completed = w.status === 'completed';
  return {
    id: w.id,
    name: w.name,
    rawPhone: w.phone,
    maskedPhone: maskPhoneNumber(w.phone),
    status: completed ? 'completed' : 'pending',
    sort: w.sort,
    ...(completed
      ? { callDuration: w.call_duration, disposition: w.disposition, notes: w.notes }
      : {}),
  };
}

export function logToWire(log: CallLog, leadId: string): Omit<LogWire, 'deleted'> | null {
  // Seeded "Earlier" logs have no date and never leave the phone.
  if (!log.at) return null;
  return {
    id: log.id,
    lead_id: leadId,
    called_at: log.at,
    duration: log.duration,
    disposition: log.disposition,
    notes: log.notes,
  };
}

export function logFromWire(w: LogWire): CallLog {
  return {
    id: w.id,
    timestamp: formatDateTime(new Date(w.called_at)),
    at: w.called_at,
    duration: w.duration,
    disposition: w.disposition,
    notes: w.notes,
    ...(w.recording ? { recordingId: w.recording.id } : {}),
  };
}

/**
 * What the phone has that the server does not, and what the server has that the phone no longer
 * does. A lead on a call that the server already knows is left alone until the call ends. Returns `null` when there is nothing.
 */
export function diffForPush(
  contacts: readonly LeadContact[],
  callLogs: Readonly<Record<string, readonly CallLog[]>>,
  known: Known,
): PushBatch | null {
  const leads: Omit<LeadWire, 'deleted'>[] = [];
  const present = new Set<string>();
  for (const c of contacts) {
    present.add(c.id);
    const wire = leadToWire(c);
    // A lead on a call keeps what the server has until the call ends; but a lead the server
    // has never seen (a number just dialled) is sent now, so every device lists it at once.
    if (c.status === 'in-call' && known.leads.has(c.id)) continue;
    if (known.leads.get(c.id) !== leadKey(wire)) leads.push(wire);
  }
  const deleteLeadIds = [...known.leads.keys()].filter((id) => !present.has(id));

  const logs: Omit<LogWire, 'deleted'>[] = [];
  const localLogIds = new Set<string>();
  for (const [leadId, list] of Object.entries(callLogs)) {
    for (const log of list) {
      localLogIds.add(log.id);
      if (known.logs.has(log.id)) continue;
      const wire = logToWire(log, leadId);
      if (wire) logs.push(wire);
    }
  }
  // Seeded logs (no date) were never sent, so they are not "deleted" either.
  const deleteLogIds = [...known.logs].filter((id) => !localLogIds.has(id));

  if (!leads.length && !logs.length && !deleteLeadIds.length && !deleteLogIds.length) return null;
  return {
    ...(leads.length ? { leads } : {}),
    ...(logs.length ? { logs } : {}),
    ...(deleteLeadIds.length ? { deleteLeadIds } : {}),
    ...(deleteLogIds.length ? { deleteLogIds } : {}),
  };
}

/** Records that the server now holds what a pushed batch carried. */
export function markPushed(known: Known, batch: PushBatch): void {
  for (const w of batch.leads ?? []) known.leads.set(w.id, leadKey(w));
  for (const w of batch.logs ?? []) known.logs.add(w.id);
  for (const id of batch.deleteLeadIds ?? []) known.leads.delete(id);
  for (const id of batch.deleteLogIds ?? []) {
    known.logs.delete(id);
    known.recordings.delete(id);
  }
}
