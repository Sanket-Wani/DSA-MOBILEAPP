import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { createAndroidRecorder, type DsaRecorderNative } from './android';
import { createUnavailableRecorder } from './unavailable';
import type { Recorder } from './types';

export * from './types';
export { collectAndUpload, uploadPending, type UploadFn } from './upload';
export { refreshRetention, type PolicyFn } from './retention';
export { playServerRecording, type DownloadFn, type PlayResult } from './playback';
export { judgeReadiness, MODE_AUTOMATIC, type Readiness, type ReadinessState } from './readiness';

/**
 * Picks the recorder for this build. An Android development build on Android 12+ -> native;
 * anything else (iOS, Expo Go where the native module is missing, Android below 12) -> unavailable.
 */
function resolveRecorder(): Recorder {
  if (Platform.OS !== 'android') return createUnavailableRecorder('not-android');
  const native = requireOptionalNativeModule<DsaRecorderNative>('DsaRecorder');
  if (!native) return createUnavailableRecorder('no-native-module');
  const support = native.support();
  return support === 'supported'
    ? createAndroidRecorder(native)
    : createUnavailableRecorder(support);
}

export const recorder: Recorder = resolveRecorder();
