import { formatDateTime } from '@/lib/format';

import { INITIAL_LEADS, seedCallLogs } from './seed';
import type { ActiveCallState, CallLog, LeadContact } from './types';

/**
 * Pure state machine for the Telecalling screen. It reproduces the web screen's behaviour
 * (see docs/modules/MOD-TC/ANALYSIS.md) and has no timers or I/O: the hook drives `connect` and
 * `tick`, and every action that needs the time receives it, so the logic is deterministic to test.
 */

export interface TelecallingState {
  contacts: LeadContact[];
  callLogs: Record<string, CallLog[]>;
  selectedId: string | null;
  activeCall: ActiveCallState | null;
  uploadedFileName: string | null;
  uploadError: string | null;
  uploadSuccess: string | null;
}

export type ToggleKey = 'isSpeaker' | 'isMuted' | 'isRecording' | 'showKeypad';

export type TelecallingAction =
  | { type: 'startCall'; contactId: string; at: Date }
  | { type: 'connect' }
  /** A real call connected (from the phone); the timer counts from `connectedAtMs`. */
  | { type: 'connected'; connectedAtMs: number }
  /** The call ended on the phone (hung up, declined, busy); the dialer stays for the outcome. */
  | { type: 'callEnded'; nowMs: number }
  /** The call could not be placed after all: undo `startCall`. */
  | { type: 'abortCall' }
  /** iOS: the system dialer was opened, so only a log without duration can be written. */
  | { type: 'logDialled'; contactId: string; at: Date }
  | { type: 'tick'; nowMs?: number }
  | { type: 'toggle'; key: ToggleKey }
  | { type: 'setDisposition'; value: string }
  | { type: 'pressKey'; key: string }
  | { type: 'endCall'; at: Date }
  | { type: 'select'; contactId: string }
  | { type: 'addDialled'; contact: LeadContact }
  | { type: 'loadLeads'; contacts: LeadContact[]; fileName: string }
  | { type: 'uploadFailed'; message: string }
  | { type: 'resetLeads' }
  /** The server's queue and logs, replacing what the phone has (the first load). */
  | { type: 'syncReplace'; contacts: LeadContact[]; callLogs: Record<string, CallLog[]> }
  /** Changes made on another device: leads and logs to add or update, and ids removed. */
  | {
      type: 'syncMerge';
      leads: LeadContact[];
      logs: { leadId: string; log: CallLog }[];
      removedLeadIds: string[];
      removedLogIds: string[];
    };

const bySort = (a: LeadContact, b: LeadContact) => (a.sort ?? 0) - (b.sort ?? 0);
const sortsOf = (contacts: readonly LeadContact[]) => contacts.map((c) => c.sort ?? 0);
/** One above the top of the queue, so a new lead goes first. */
const topSort = (contacts: readonly LeadContact[]) =>
  contacts.length ? Math.min(...sortsOf(contacts)) - 1 : 1;
/** One below the end of the queue. */
const bottomSort = (contacts: readonly LeadContact[]) =>
  contacts.length ? Math.max(...sortsOf(contacts)) + 1 : 1;
const newestFirst = (a: CallLog, b: CallLog) => (b.at ?? '').localeCompare(a.at ?? '');

export function createInitialState(): TelecallingState {
  return {
    contacts: INITIAL_LEADS.map((c) => ({ ...c })),
    callLogs: seedCallLogs(),
    selectedId: null,
    activeCall: null,
    uploadedFileName: null,
    uploadError: null,
    uploadSuccess: null,
  };
}

/**
 * Seconds on the call. A real call counts from the phone's connect time (so it stays right if the
 * app was in the background); the simulated call, which has no connect time, adds one per tick.
 */
function elapsed(call: ActiveCallState, nowMs?: number): number {
  if (call.connectedAtMs !== undefined && nowMs !== undefined) {
    return Math.max(0, Math.floor((nowMs - call.connectedAtMs) / 1000));
  }
  return call.status === 'connected' ? call.duration + 1 : call.duration;
}

/** Completes the active call: updates the lead, prepends a log, selects the lead, closes the dialer. */
function completeCall(state: TelecallingState, at: Date): TelecallingState {
  const call = state.activeCall;
  if (!call) return state;

  const disposition = call.disposition || 'Completed';
  const existing = state.callLogs[call.contactId] ?? [];
  const log: CallLog = {
    id: `log-${at.getTime()}-${existing.length}`,
    timestamp: formatDateTime(at),
    at: at.toISOString(),
    duration: call.duration,
    disposition,
    notes: call.notes,
  };

  return {
    ...state,
    contacts: state.contacts.map((c) =>
      c.id === call.contactId
        ? {
            ...c,
            status: 'completed',
            callDuration: call.duration,
            disposition,
            notes: call.notes,
          }
        : c,
    ),
    callLogs: { ...state.callLogs, [call.contactId]: [log, ...existing] },
    selectedId: call.contactId,
    activeCall: null,
  };
}

export function telecallingReducer(
  state: TelecallingState,
  action: TelecallingAction,
): TelecallingState {
  switch (action.type) {
    case 'startCall': {
      const contact = state.contacts.find((c) => c.id === action.contactId);
      if (!contact) return state;
      // Pressing Call on the lead already in a call does nothing.
      if (state.activeCall?.contactId === action.contactId) return state;

      // A call on another lead ends the active one first (the web comment's stated intent).
      const base = state.activeCall ? completeCall(state, action.at) : state;
      return {
        ...base,
        selectedId: contact.id,
        contacts: base.contacts.map((c) => (c.id === contact.id ? { ...c, status: 'in-call' } : c)),
        activeCall: {
          contactId: contact.id,
          name: contact.name,
          maskedPhone: contact.maskedPhone,
          status: 'dialing',
          duration: 0,
          isMuted: false,
          isSpeaker: true,
          isRecording: false,
          showKeypad: false,
          keypadInput: '',
          disposition: '',
          notes: '',
        },
      };
    }

    case 'connect':
      if (!state.activeCall || state.activeCall.status !== 'dialing') return state;
      return { ...state, activeCall: { ...state.activeCall, status: 'connected' } };

    case 'connected':
      if (!state.activeCall || state.activeCall.status !== 'dialing') return state;
      return {
        ...state,
        activeCall: {
          ...state.activeCall,
          status: 'connected',
          connectedAtMs: action.connectedAtMs,
          duration: 0,
        },
      };

    case 'callEnded': {
      const call = state.activeCall;
      if (!call || call.status === 'ended') return state;
      return {
        ...state,
        activeCall: { ...call, status: 'ended', duration: elapsed(call, action.nowMs) },
      };
    }

    case 'abortCall': {
      const call = state.activeCall;
      if (!call) return state;
      return {
        ...state,
        contacts: state.contacts.map((c) =>
          c.id === call.contactId
            ? { ...c, status: c.callDuration === undefined ? 'pending' : 'completed' }
            : c,
        ),
        activeCall: null,
      };
    }

    case 'logDialled': {
      const existing = state.callLogs[action.contactId] ?? [];
      const log: CallLog = {
        id: `log-${action.at.getTime()}-${existing.length}`,
        timestamp: formatDateTime(action.at),
        at: action.at.toISOString(),
        duration: 0,
        disposition: 'Dialled',
        notes: '',
      };
      return {
        ...state,
        contacts: state.contacts.map((c) =>
          c.id === action.contactId
            ? { ...c, status: 'completed', callDuration: 0, disposition: 'Dialled' }
            : c,
        ),
        callLogs: { ...state.callLogs, [action.contactId]: [log, ...existing] },
        selectedId: action.contactId,
      };
    }

    case 'tick':
      if (!state.activeCall || state.activeCall.status !== 'connected') return state;
      return {
        ...state,
        activeCall: { ...state.activeCall, duration: elapsed(state.activeCall, action.nowMs) },
      };

    case 'toggle':
      if (!state.activeCall) return state;
      return {
        ...state,
        activeCall: { ...state.activeCall, [action.key]: !state.activeCall[action.key] },
      };

    case 'setDisposition':
      if (!state.activeCall) return state;
      return { ...state, activeCall: { ...state.activeCall, disposition: action.value } };

    case 'pressKey':
      if (!state.activeCall) return state;
      return {
        ...state,
        activeCall: {
          ...state.activeCall,
          keypadInput: state.activeCall.keypadInput + action.key,
        },
      };

    case 'endCall':
      return completeCall(state, action.at);

    case 'select':
      // Tapping the lead that is already open closes its details.
      return {
        ...state,
        selectedId: state.selectedId === action.contactId ? null : action.contactId,
      };

    case 'addDialled':
      // A number typed on the dial pad joins the top of the queue, so it is called, logged and
      // shown like any other lead.
      return {
        ...state,
        contacts: [{ ...action.contact, sort: topSort(state.contacts) }, ...state.contacts],
        selectedId: action.contact.id,
      };

    case 'loadLeads':
      // Uploaded leads are ADDED to the queue: the existing contacts, their call logs, the
      // selection and any call in progress are kept (owner decision 2026-11-27; the web replaces).
      return {
        ...state,
        contacts: [
          ...state.contacts,
          ...action.contacts.map((c, i) => ({ ...c, sort: bottomSort(state.contacts) + i })),
        ],
        uploadedFileName: action.fileName,
        uploadError: null,
        uploadSuccess: `Successfully loaded ${action.contacts.length} contacts from "${action.fileName}"!`,
      };

    case 'uploadFailed':
      return { ...state, uploadError: action.message, uploadSuccess: null };

    case 'syncReplace': {
      // The call in progress is this phone's own: keep its lead and its status.
      const activeId = state.activeCall?.contactId;
      let contacts = action.contacts.map((c) =>
        c.id === activeId ? { ...c, status: 'in-call' as const } : c,
      );
      if (activeId && !contacts.some((c) => c.id === activeId)) {
        const mine = state.contacts.find((c) => c.id === activeId);
        if (mine) contacts = [...contacts, mine];
      }
      return {
        ...state,
        contacts: contacts.sort(bySort),
        callLogs: action.callLogs,
        selectedId: contacts.some((c) => c.id === state.selectedId) ? state.selectedId : null,
      };
    }

    case 'syncMerge': {
      const activeId = state.activeCall?.contactId;
      const removed = new Set(action.removedLeadIds.filter((id) => id !== activeId));
      const incoming = new Map(action.leads.map((c) => [c.id, c]));
      const kept = state.contacts
        .filter((c) => !removed.has(c.id))
        .map((c) => {
          const next = incoming.get(c.id);
          incoming.delete(c.id);
          if (!next) return c;
          return c.id === activeId ? { ...next, status: 'in-call' as const } : next;
        });
      const contacts = [...kept, ...incoming.values()].sort(bySort);

      const callLogs: Record<string, CallLog[]> = { ...state.callLogs };
      for (const id of removed) delete callLogs[id];
      const gone = new Set(action.removedLogIds);
      if (gone.size > 0) {
        for (const [leadId, list] of Object.entries(callLogs)) {
          callLogs[leadId] = list.filter((l) => !gone.has(l.id));
        }
      }
      for (const { leadId, log } of action.logs) {
        const list = callLogs[leadId] ?? [];
        callLogs[leadId] = [...list.filter((l) => l.id !== log.id), log].sort(newestFirst);
      }
      return {
        ...state,
        contacts,
        callLogs,
        selectedId: contacts.some((c) => c.id === state.selectedId) ? state.selectedId : null,
      };
    }

    case 'resetLeads':
      return { ...createInitialState() };
  }
}
