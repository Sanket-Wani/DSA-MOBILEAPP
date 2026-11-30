import { File } from 'expo-file-system';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { shareTextFile } from '@/lib/shareFile';

import { createInitialState, telecallingReducer } from './callState';
import { cleanNumber, dialer as defaultDialer, type Dialer, type DialerSim } from './dialer';
import { filterContacts } from './filter';
import {
  LEADS_PICKER_MIME_TYPES,
  SAMPLE_FILE_NAME,
  UPLOAD_MESSAGES,
  buildSampleCsv,
  parseLeadsFile,
} from './leadsFile';
import { maskPhoneNumber } from './phone';
import { defaultSyncApi, useTelecallingSync, type TelecallingSyncApi } from './useTelecallingSync';
import { CONNECT_DELAY_MS, TICK_MS, type FilterTab, type LeadContact } from './types';
import type { ToggleKey } from './callState';

/**
 * The name shown in the success message. Android document providers often give an internal id
 * (e.g. `acc=3;doc=encoded=...`) instead of the file name, which is useless to read.
 */
export const shownFileName = (name: string): string =>
  /\.(csv|xlsx)$/i.test(name) && !/[;=]/.test(name) ? name : 'the selected file';

export const SAMPLE_SHARE_ERROR = 'Could not share the sample file on this device.';

/** Messages for a call that could not start. Plain text: no number, no raw native error. */
export const CALL_NOTICE = {
  needDefault: 'Calling needs DSA to be your phone app. Tap Call again and allow it.',
  needPermission: 'Allow phone access so DSA can place calls.',
  noSim: 'No SIM card was found in this phone.',
  failed: 'The call could not be placed. Please try again.',
  badNumber: 'This lead has no valid phone number.',
} as const;

export interface SimChoice {
  contactId: string;
  sims: DialerSim[];
}

/**
 * Screen logic for Telecalling: the pure reducer, real or simulated calls through the `Dialer`,
 * search/tab filtering, lead upload and the sample template. Lead state is in memory.
 *
 * The raw phone number is read from the lead only at the moment of dialling and handed to the
 * dialer; it is never put in the reducer, the call state or a message.
 */
export function useTelecalling(
  dialer: Dialer = defaultDialer,
  sync: TelecallingSyncApi | null = defaultSyncApi,
) {
  const [state, dispatch] = useReducer(telecallingReducer, undefined, createInitialState);
  // The queue and every call log are shared with the server, live (see useTelecallingSync).
  const syncStatus = useTelecallingSync(sync, state, dispatch);
  // Latest state for the async call flow, which must not use the state captured when it started.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const [callNotice, setCallNotice] = useState<string | null>(null);
  const [simChoice, setSimChoice] = useState<SimChoice | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  // Call clock. Simulated: Dialing -> Connected after 1.4 s. Real: the phone reports the state.
  // Either way the timer ticks every second while connected.
  const activeContactId = state.activeCall?.contactId ?? null;
  useEffect(() => {
    if (!activeContactId) return;
    const connectTimer =
      dialer.mode === 'simulated'
        ? setTimeout(() => dispatch({ type: 'connect' }), CONNECT_DELAY_MS)
        : undefined;
    const interval = setInterval(() => dispatch({ type: 'tick', nowMs: Date.now() }), TICK_MS);
    return () => {
      clearTimeout(connectTimer);
      clearInterval(interval);
    };
  }, [activeContactId, dialer.mode]);

  // Real call events from the phone. Calls made or received elsewhere are not ours.
  useEffect(() => {
    if (dialer.mode !== 'native') return;
    return dialer.subscribe((event) => {
      if (!event.outgoing) return;
      if (event.state === 'connected') {
        dispatch({ type: 'connected', connectedAtMs: event.connectedAtMs });
      } else if (event.state === 'ended') {
        dispatch({ type: 'callEnded', nowMs: Date.now() });
      }
    });
  }, [dialer]);

  const filteredContacts = useMemo(
    () => filterContacts(state.contacts, searchQuery, filterTab),
    [state.contacts, searchQuery, filterTab],
  );

  const selectedContact = useMemo(
    () => state.contacts.find((c) => c.id === state.selectedId) ?? null,
    [state.contacts, state.selectedId],
  );
  const selectedLogs = state.selectedId ? (state.callLogs[state.selectedId] ?? []) : [];

  /** Places the call on the phone (the SIM is known by now), then shows the call view. */
  const dial = useCallback(
    async (contactId: string, simId?: string) => {
      const current = stateRef.current;
      const contact = current.contacts.find((c) => c.id === contactId);
      if (!contact || current.activeCall?.contactId === contactId) return;

      // A call on another lead ends the active one first (the reducer logs it).
      if (current.activeCall) dialer.hangUp();
      dispatch({ type: 'startCall', contactId, at: new Date() });
      try {
        await dialer.placeCall(cleanNumber(contact.rawPhone), simId);
      } catch {
        dispatch({ type: 'abortCall' });
        setCallNotice(CALL_NOTICE.failed);
      }
    },
    [dialer],
  );

  /**
   * Call button. Simulated: starts the simulation. iOS: opens the system dialer and logs it.
   * Android: make DSA the phone app if needed, ask for permissions, let the user pick a SIM when
   * there are several, then place the call.
   */
  const startCall = useCallback(
    async (contactId: string, added?: LeadContact) => {
      setCallNotice(null);
      const contact = added ?? stateRef.current.contacts.find((c) => c.id === contactId);
      if (!contact) return;

      if (dialer.mode === 'simulated') {
        dispatch({ type: 'startCall', contactId, at: new Date() });
        return;
      }
      if (dialer.mode === 'system') {
        try {
          await dialer.placeCall(cleanNumber(contact.rawPhone));
          dispatch({ type: 'logDialled', contactId, at: new Date() });
        } catch {
          setCallNotice(CALL_NOTICE.badNumber);
        }
        return;
      }

      try {
        if (!(await dialer.isDefaultDialer()) && !(await dialer.requestDefaultDialer())) {
          setCallNotice(CALL_NOTICE.needDefault);
          return;
        }
        if (!(await dialer.ensurePermissions())) {
          setCallNotice(CALL_NOTICE.needPermission);
          return;
        }
        const sims = await dialer.listSims();
        if (sims.length === 0) {
          setCallNotice(CALL_NOTICE.noSim);
        } else if (sims.length === 1) {
          await dial(contactId, sims[0]!.id);
        } else {
          setSimChoice({ contactId, sims });
        }
      } catch {
        setCallNotice(CALL_NOTICE.failed);
      }
    },
    [dialer, dial],
  );

  /** Dial pad: the typed number becomes a lead at the top of the queue and is called. */
  const dialNumber = useCallback(
    (typed: string) => {
      const rawPhone = cleanNumber(typed);
      if (rawPhone.length < 3) return;
      const contact: LeadContact = {
        id: `dialled-${Date.now()}`,
        name: 'Dialled number',
        rawPhone,
        maskedPhone: maskPhoneNumber(rawPhone),
        status: 'pending',
      };
      dispatch({ type: 'addDialled', contact });
      void startCall(contact.id, contact);
    },
    [startCall],
  );

  const chooseSim = useCallback(
    (simId: string) => {
      const choice = simChoice;
      setSimChoice(null);
      if (choice) void dial(choice.contactId, simId);
    },
    [simChoice, dial],
  );
  const cancelSimChoice = useCallback(() => setSimChoice(null), []);

  const endCall = useCallback(() => {
    // Hang up the real call unless the other side already did.
    if (dialer.mode === 'native' && stateRef.current.activeCall?.status !== 'ended') {
      dialer.hangUp();
    }
    dispatch({ type: 'endCall', at: new Date() });
  }, [dialer]);
  const selectContact = useCallback(
    (contactId: string) => dispatch({ type: 'select', contactId }),
    [],
  );
  const toggle = useCallback((key: ToggleKey) => dispatch({ type: 'toggle', key }), []);
  const setDisposition = useCallback(
    (value: string) => dispatch({ type: 'setDisposition', value }),
    [],
  );
  const pressKey = useCallback((key: string) => dispatch({ type: 'pressKey', key }), []);
  const resetLeads = useCallback(() => dispatch({ type: 'resetLeads' }), []);

  /** Opens the system file picker, then loads the leads or shows the web's error banner. */
  const uploadLeads = useCallback(async () => {
    let picked;
    try {
      // Only spreadsheet files are offered: .xlsx and .csv (Android also labels a .csv from Excel
      // as application/vnd.ms-excel). What is picked is checked again after, by name and content.
      picked = await File.pickFileAsync({ mimeTypes: LEADS_PICKER_MIME_TYPES });
    } catch {
      dispatch({ type: 'uploadFailed', message: UPLOAD_MESSAGES.unreadable });
      return;
    }
    if (picked.canceled) return;

    const file = picked.result;
    const result = await parseLeadsFile({
      name: file.name,
      type: file.type,
      size: file.size,
      text: () => file.text(),
      arrayBuffer: () => file.arrayBuffer(),
    });
    if (result.ok) {
      dispatch({
        type: 'loadLeads',
        contacts: result.contacts,
        fileName: shownFileName(file.name),
      });
    } else {
      dispatch({ type: 'uploadFailed', message: result.error });
    }
  }, []);

  /** Writes the sample template to the cache and opens the system share sheet. */
  const shareSample = useCallback(async () => {
    const result = await shareTextFile({
      fileName: SAMPLE_FILE_NAME,
      content: buildSampleCsv(),
      mimeType: 'text/csv',
      uti: 'public.comma-separated-values-text',
    });
    if (!result.ok) dispatch({ type: 'uploadFailed', message: SAMPLE_SHARE_ERROR });
  }, []);

  return {
    state,
    syncStatus,
    searchQuery,
    setSearchQuery,
    filterTab,
    setFilterTab,
    filteredContacts,
    selectedContact,
    selectedLogs,
    startCall,
    dialNumber,
    endCall,
    callNotice,
    simChoice,
    chooseSim,
    cancelSimChoice,
    selectContact,
    toggle,
    setDisposition,
    pressKey,
    resetLeads,
    uploadLeads,
    shareSample,
  };
}
