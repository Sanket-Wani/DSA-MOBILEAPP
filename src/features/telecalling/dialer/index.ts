import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { createAndroidDialer, type DsaDialerNative } from './android';
import { simulatedDialer } from './simulated';
import { systemDialer } from './system';
import type { Dialer } from './types';

export * from './types';

/**
 * Picks the dialer for this build. Android development build -> native; iOS -> system dialer;
 * anything else (Expo Go, where the native module is missing) -> the simulation, so the rest of
 * the app keeps working.
 */
function resolveDialer(): Dialer {
  if (Platform.OS === 'android') {
    const native = requireOptionalNativeModule<DsaDialerNative>('DsaDialer');
    return native ? createAndroidDialer(native) : simulatedDialer;
  }
  return Platform.OS === 'ios' ? systemDialer : simulatedDialer;
}

export const dialer: Dialer = resolveDialer();
