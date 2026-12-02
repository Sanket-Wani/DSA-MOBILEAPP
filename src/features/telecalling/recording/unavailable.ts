import type { Recorder } from './types';

/**
 * No recorder here: iOS, Expo Go (the native module is missing) and Android below 12. Every call is
 * a harmless no-op or an honest "not ready", so Telecalling carries on exactly as it did before
 * recording existed.
 */
export const createUnavailableRecorder = (reason: string): Recorder => ({
  mode: 'unavailable',
  reason,
  setupStep: async () => 'CHECKING',
  ensurePermissions: async () => false,
  acknowledgeDebugging: () => undefined,
  chooseKeepPaired: async () => 'WAITING',
  openAboutPhone: () => undefined,
  openSettings: () => undefined,
  finishSetup: async () => ({ ok: false, message: 'Recording is not available on this device.' }),
  startRecorder: async () => ({ ok: false, message: 'Recording is not available on this device.' }),
  setRecorderOn: async (on) => ({ on, sent: false }),
  noteCall: () => undefined,
  collectRecordings: async () => ({ saved: 0, kept: 0, failed: 0, discarded: 0 }),
  listRecordings: async () => [],
  openRecording: () => false,
  shareRecording: () => false,
  markRecordingUploaded: () => false,
  openDownloadedRecording: () => false,
  applyRetention: () => 0,
  discardExpiredRecording: () => false,
  status: async () => ({
    running: false,
    on: false,
    watching: false,
    looperOk: false,
    mode: -1,
    inCall: false,
  }),
});
