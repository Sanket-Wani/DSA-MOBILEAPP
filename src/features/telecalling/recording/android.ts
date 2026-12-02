import { PermissionsAndroid, Platform } from 'react-native';

import type {
  ActionResult,
  CollectResult,
  KeepPairedOutcome,
  Recorder,
  RecordingItem,
  RecorderStatus,
  SetupStep,
} from './types';

/** The Kotlin module in `modules/dsa-recorder`, as seen from JavaScript. */
export interface DsaRecorderNative {
  support(): string;
  setupStep(): Promise<string>;
  acknowledgeDebugging(): void;
  chooseKeepPaired(keep: boolean): Promise<string>;
  openAboutPhone(): void;
  openSettings(): void;
  finishSetup(): Promise<ActionResult>;
  startRecorder(): Promise<ActionResult>;
  setRecorderOn(on: boolean): Promise<{ on: boolean; sent: boolean }>;
  recorderStatus(): Promise<RecorderStatus>;
  noteCall(leadId: string, leadName: string): void;
  collectRecordings(): Promise<CollectResult>;
  listRecordings(): Promise<RecordingItem[]>;
  openRecording(name: string): boolean;
  shareRecording(name: string): boolean;
  markRecordingUploaded(name: string): boolean;
  openDownloadedRecording(fileName: string): boolean;
  applyRetention(cutoffMs: number | null): number;
  discardExpiredRecording(name: string): boolean;
}

const STEPS: readonly SetupStep[] = [
  'CHECKING',
  'NEEDS_PERMISSIONS',
  'NEEDS_DEBUGGING_CHOICE',
  'NEEDS_KEEP_PAIRED_CHOICE',
  'NEEDS_DEVELOPER_OPTIONS',
  'NEEDS_PAIRING',
  'NEEDS_CONNECTION',
  'FINISHING',
  'READY',
];

/** A step name the native side sent, or CHECKING for one this build does not know (never a crash). */
export const parseStep = (value: string): SetupStep =>
  (STEPS as readonly string[]).includes(value) ? (value as SetupStep) : 'CHECKING';

const OUTCOMES: readonly KeepPairedOutcome[] = ['DONE', 'WAITING', 'REFUSED'];
const parseOutcome = (value: string): KeepPairedOutcome =>
  (OUTCOMES as readonly string[]).includes(value) ? (value as KeepPairedOutcome) : 'WAITING';

/** Android development build, Android 12+: the real recorder. */
export function createAndroidRecorder(native: DsaRecorderNative): Recorder {
  return {
    mode: 'native',
    reason: null,
    setupStep: async () => parseStep(await native.setupStep()),
    ensurePermissions: async () => {
      // Notifications are where the pairing code is typed; from Android 13 they are a runtime permission.
      if (Number(Platform.Version) < 33) return true;
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    },
    acknowledgeDebugging: () => native.acknowledgeDebugging(),
    chooseKeepPaired: async (keep) => parseOutcome(await native.chooseKeepPaired(keep)),
    openAboutPhone: () => native.openAboutPhone(),
    openSettings: () => native.openSettings(),
    finishSetup: () => native.finishSetup(),
    startRecorder: () => native.startRecorder(),
    setRecorderOn: (on) => native.setRecorderOn(on),
    status: () => native.recorderStatus(),
    noteCall: (leadId, leadName) => native.noteCall(leadId, leadName),
    collectRecordings: () => native.collectRecordings(),
    listRecordings: () => native.listRecordings(),
    openRecording: (name) => native.openRecording(name),
    shareRecording: (name) => native.shareRecording(name),
    markRecordingUploaded: (name) => native.markRecordingUploaded(name),
    openDownloadedRecording: (fileName) => native.openDownloadedRecording(fileName),
    applyRetention: (cutoffMs) => native.applyRetention(cutoffMs),
    discardExpiredRecording: (name) => native.discardExpiredRecording(name),
  };
}
