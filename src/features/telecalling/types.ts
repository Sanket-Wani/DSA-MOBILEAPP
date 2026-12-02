/** Domain types for the Telecalling module (ported from the web screen's data model). */

export type LeadStatus = 'pending' | 'in-call' | 'completed';

export type FilterTab = 'all' | 'pending' | 'completed';

export interface LeadContact {
  id: string;
  name: string;
  /** Kept in memory for search only. Never rendered, logged or persisted. */
  rawPhone: string;
  maskedPhone: string;
  status: LeadStatus;
  /** Place in the queue (smaller is higher); shared with the server so every device agrees. */
  sort?: number;
  /** Seconds. */
  callDuration?: number;
  disposition?: string;
  notes?: string;
}

export interface CallLog {
  id: string;
  /** Pre-formatted display string ("04 Jan 2026, 10:30 AM") or "Earlier" for seeded logs. */
  timestamp: string;
  /** When the call was made (ISO), for the server; seeded logs have none. */
  at?: string;
  /** Seconds. */
  duration: number;
  disposition: string;
  notes: string;
  /** The call's audio on the server, once the phone has uploaded it. Never carries a number. */
  recordingId?: string;
}

export type CallStatus = 'dialing' | 'connected' | 'ended';

export interface ActiveCallState {
  contactId: string;
  name: string;
  maskedPhone: string;
  status: CallStatus;
  /** Seconds, counted only while connected. */
  duration: number;
  /** Real calls: when the phone reported the call connected (epoch ms); the timer counts from it. */
  connectedAtMs?: number;
  isMuted: boolean;
  isSpeaker: boolean;
  isRecording: boolean;
  showKeypad: boolean;
  keypadInput: string;
  disposition: string;
  notes: string;
}

/** Status text shown on the dialer card and the full-screen call view. */
export const CALL_STATUS_LABEL: Record<CallStatus, string> = {
  dialing: 'DIALING...',
  connected: 'CONNECTED',
  ended: 'CALL ENDED',
};

export const DISPOSITIONS = ['Interested', 'Follow Up', 'RNR', 'Busy', 'Not Interested'] as const;

export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'] as const;

/** The web simulates connecting for 1.4 s, then ticks the timer every second. */
export const CONNECT_DELAY_MS = 1400;
export const TICK_MS = 1000;
