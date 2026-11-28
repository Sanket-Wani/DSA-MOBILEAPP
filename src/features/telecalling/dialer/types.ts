/**
 * The one interface through which Telecalling places calls (MOD-DLR). Screens and the hook only
 * ever see this; Android native code, iOS `tel:` and the simulation each implement it.
 */

/**
 * - `native`: Android development build; DSA is the phone app, calls are real and tracked.
 * - `system`: iOS; the system dialer is opened with the number. Nothing is tracked.
 * - `simulated`: no telephony (Expo Go, tests); the MOD-TC simulation runs.
 */
export type DialerMode = 'native' | 'system' | 'simulated';

export interface DialerSim {
  id: string;
  label: string;
  slot: number;
}

export interface DialerCallEvent {
  state: 'dialing' | 'connected' | 'ended';
  /** Epoch ms when the call connected (0 until then). */
  connectedAtMs: number;
  /** False for calls made or received outside this screen; those are ignored by Telecalling. */
  outgoing: boolean;
}

export interface Dialer {
  mode: DialerMode;
  isDefaultDialer(): Promise<boolean>;
  /** Shows the system "make this your phone app" prompt. Resolves true when the user agreed. */
  requestDefaultDialer(): Promise<boolean>;
  openDefaultAppSettings(): Promise<void>;
  /** Asks for the runtime permissions calling needs. Resolves true when all were granted. */
  ensurePermissions(): Promise<boolean>;
  listSims(): Promise<DialerSim[]>;
  /** The number is used for this call only. It is never stored or logged. */
  placeCall(number: string, simId?: string): Promise<void>;
  hangUp(): void;
  subscribe(listener: (event: DialerCallEvent) => void): () => void;
}

/** A number the phone may dial: digits with an optional leading +. Blocks USSD (* and #). */
export const DIALABLE_NUMBER = /^\+?[0-9]{3,15}$/;

/** Removes spaces, dashes and brackets people type into a lead file. */
export const cleanNumber = (raw: string): string => raw.replace(/[\s\-().]/g, '');
