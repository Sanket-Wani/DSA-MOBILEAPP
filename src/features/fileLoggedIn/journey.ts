import { disbStatus, isStageDone, type LoginStage, type NoteData } from './notepad';

/**
 * The file journey of the web's Status column (`FileJourney.tsx` and `journeyOf` in
 * `NewFileLoggedIn.tsx`): Login (Documents, Personal Discussion, Valuation, Legal) then
 * Sanction (the Status table) then Disbursement. Each stage unlocks when the one before it is
 * complete. Pure, over the session-only note data; nothing here is a business calculation.
 *
 * completed | active (its note is open) | pending (enabled, not completed) | disabled (an
 * earlier stage is not completed yet).
 */
export type JourneyState = 'done' | 'active' | 'pending' | 'disabled';

export const LOGIN_TABS = [
  'Documents',
  'PD',
  'Valuation',
  'Legal',
] as const satisfies readonly LoginStage[];
export type LoginTab = (typeof LOGIN_TABS)[number];

export type Journey = {
  done: Record<LoginTab, boolean>;
  loginDone: boolean;
  /** Some status is selected in the Sanction table (the tab shows its green dot). */
  statusPicked: boolean;
  sanctionDone: boolean;
  disbDone: boolean;
};

export function journeyOf(note: NoteData): Journey {
  const done = Object.fromEntries(LOGIN_TABS.map((s) => [s, isStageDone(note, s)])) as Record<
    LoginTab,
    boolean
  >;
  return {
    done,
    loginDone: LOGIN_TABS.every((s) => done[s]),
    statusPicked: note.sanctionStatus.selected !== '',
    sanctionDone: isStageDone(note, 'Sanction'),
    disbDone: disbStatus(note) === 'done',
  };
}

/** A stage node's state: disabled until its turn, active while its note is open, else done / pending. */
export const groupState = (enabled: boolean, done: boolean, open: boolean): JourneyState =>
  !enabled ? 'disabled' : open ? 'active' : done ? 'done' : 'pending';

/** Words for a tab's accessible name, as the web's tooltip ("Documents · Pending"). */
export const STATE_TEXT: Record<JourneyState, string> = {
  done: 'Completed',
  active: 'Open',
  pending: 'Pending',
  disabled: 'Unavailable',
};
