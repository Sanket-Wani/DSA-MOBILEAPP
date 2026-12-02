/**
 * The one interface through which Telecalling reaches the call recorder (MOD-REC). Screens and hooks
 * only ever see this; the Android native module and the "unavailable" stand-in each implement it,
 * the same shape as `Dialer` (MOD-DLR).
 *
 * Nothing here carries a phone number or any audio: it is setup, switching and status.
 */

/**
 * - `native`: an Android development build on Android 12+, where the recorder can run.
 * - `unavailable`: everything else (iOS, Expo Go, Android below 12): the rest of the app is unchanged.
 */
export type RecorderMode = 'native' | 'unavailable';

/** What still has to happen before this phone can record a call (Kotlin `SetupStep`). */
export type SetupStep =
  | 'CHECKING'
  | 'NEEDS_PERMISSIONS'
  | 'NEEDS_DEBUGGING_CHOICE'
  | 'NEEDS_KEEP_PAIRED_CHOICE'
  | 'NEEDS_DEVELOPER_OPTIONS'
  | 'NEEDS_PAIRING'
  | 'NEEDS_CONNECTION'
  | 'FINISHING'
  | 'READY';

/** The result of an action that can fail for a reason the person may read. */
export interface ActionResult {
  ok: boolean;
  /** Present when `ok` is false: a setup refusal's advice, never a stack trace. */
  message: string | null;
}

/** What the recorder says of itself (Kotlin `recorderStatus`). */
export interface RecorderStatus {
  /** It answers an authenticated ping: it is ours and it is up. */
  running: boolean;
  /** The recorder switch in the app is on (every call is recorded while it is). */
  on: boolean;
  /** It is hearing the phone's call events. */
  watching: boolean;
  /** The loop that delivers call events is alive. */
  looperOk: boolean;
  /** The recording mode it is in: 1 = every call, 0 = off, -1 = not known. */
  mode: number;
  inCall: boolean;
}

/** What became of the "keep this phone paired" answer. */
export type KeepPairedOutcome = 'DONE' | 'WAITING' | 'REFUSED';

export interface Recorder {
  mode: RecorderMode;
  /** Why the recorder is unavailable here, when it is (for a log or a tip; never shown as an error). */
  reason: string | null;
  setupStep(): Promise<SetupStep>;
  /** Asks for notifications (Android 13+), where the pairing code is typed. Resolves true when granted. */
  ensurePermissions(): Promise<boolean>;
  /** The person has been told what setup leaves switched on and agreed. */
  acknowledgeDebugging(): void;
  chooseKeepPaired(keep: boolean): Promise<KeepPairedOutcome>;
  openAboutPhone(): void;
  openSettings(): void;
  finishSetup(): Promise<ActionResult>;
  startRecorder(): Promise<ActionResult>;
  /** `sent`: whether a running recorder heard it. The switch is saved either way. */
  setRecorderOn(on: boolean): Promise<{ on: boolean; sent: boolean }>;
  status(): Promise<RecorderStatus>;
  /** Telecalling is about to dial this lead (id and name as shown in Telecalling): the next recording that starts is that call's. No number is passed. */
  noteCall(leadId: string, leadName: string): void;
  /** Saves the recordings the recorder holds into the app's folder. Counts only. */
  collectRecordings(): Promise<CollectResult>;
  /** The saved recordings, newest first. */
  listRecordings(): Promise<RecordingItem[]>;
  /** Opens it in the phone's player. False when the file is gone. */
  openRecording(name: string): boolean;
  shareRecording(name: string): boolean;
  /** The server holds this recording now, so it is not sent again. */
  markRecordingUploaded(name: string): boolean;
  /** Plays a recording the app fetched from the server into the cache, by its file name only. */
  openDownloadedRecording(fileName: string): boolean;
  /** Deletes the saved recordings older than the server's cutoff (epoch ms; null = the last one read); returns how many. */
  applyRetention(cutoffMs: number | null): number;
  /** The server refused this recording as past its retention period: deletes it. */
  discardExpiredRecording(name: string): boolean;
}

/** What a collection run did: recordings saved, left on the recorder for next time, or that could not be read. */
export interface CollectResult {
  saved: number;
  kept: number;
  failed: number;
  /** Recordings of calls not placed from Telecalling, removed from the recorder without being saved. */
  discarded: number;
}

/** One saved recording. Never carries a phone number: a lead is named by its id. */
export interface RecordingItem {
  /** The file name; also the key for open, share and delete. */
  name: string;
  startedAtMs: number;
  incoming: boolean;
  /** The call was joined part-way: the start is missing. */
  joined: boolean;
  /** The lead the call was placed for from Telecalling; null for any other call. */
  leadId: string | null;
  /** The lead's name exactly as Telecalling had it when the call was placed. */
  leadName: string | null;
  sizeBytes: number;
  /** Length in seconds, null when the file could not be read. */
  durationSec: number | null;
  /** Where the file is on the phone (for the upload). */
  uri: string;
  /** The server already has it. */
  uploaded: boolean;
}
