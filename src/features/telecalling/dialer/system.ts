import { Linking } from 'react-native';

import { simulatedDialer } from './simulated';
import { DIALABLE_NUMBER, type Dialer } from './types';

/**
 * iOS: an app cannot be the phone app or place a call silently. `tel:` opens the system dialer,
 * which asks the user to confirm and (on dual-SIM phones) choose the line.
 */
export const systemDialer: Dialer = {
  ...simulatedDialer,
  mode: 'system',
  placeCall: async (number) => {
    if (!DIALABLE_NUMBER.test(number)) throw new Error('Not a dialable number');
    await Linking.openURL(`tel:${number}`);
  },
};
