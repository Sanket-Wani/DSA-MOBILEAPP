import type { RecorderStatus } from './types';

/**
 * What the recorder's own answer says about whether the next call will be recorded - a pure reading
 * of `RecorderStatus`, so every case is a test. It is NOT proof that both sides of a call are
 * captured: that depends on the phone's audio hardware and is seen only on a real call (milestone M2,
 * ACCEPTANCE_CRITERIA AC-31). "Ready" here means the recorder is up, hears calls and is switched on.
 */
export type ReadinessState = 'unknown' | 'not-running' | 'not-hearing' | 'off' | 'ready';

export interface Readiness {
  state: ReadinessState;
  /** One plain sentence for the person. */
  text: string;
}

/** The recorder mode that records every call (Kotlin `RecorderConstants.MODE_AUTOMATIC`). */
export const MODE_AUTOMATIC = 1;

export function judgeReadiness(status: RecorderStatus | null): Readiness {
  if (status === null) {
    return { state: 'unknown', text: 'Could not ask the recorder.' };
  }
  if (!status.running) {
    return {
      state: 'not-running',
      text: 'The recorder is not running. Start it (this needs Wi-Fi) before calling.',
    };
  }
  if (!status.watching || !status.looperOk) {
    return {
      state: 'not-hearing',
      text: 'The recorder is running but is not hearing calls. Start it again.',
    };
  }
  if (!status.on || status.mode !== MODE_AUTOMATIC) {
    return { state: 'off', text: 'Recording is switched off. Calls are not recorded.' };
  }
  return { state: 'ready', text: 'Ready: calls will be recorded.' };
}
