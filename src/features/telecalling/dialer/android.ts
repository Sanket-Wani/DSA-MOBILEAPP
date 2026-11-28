import { Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';

import type { Dialer, DialerCallEvent, DialerSim } from './types';
import { DIALABLE_NUMBER } from './types';

/** The Kotlin module in `modules/dsa-dialer`, as seen from JavaScript. */
export interface DsaDialerNative {
  isDefaultDialer(): boolean;
  requestDefaultDialer(): Promise<boolean>;
  listSims(): Promise<DialerSim[]>;
  placeCall(number: string, simId: string | null): Promise<void>;
  hangUp(): void;
  addListener(event: 'onCallState', listener: (event: DialerCallEvent) => void): { remove(): void };
}

const permissionsNeeded = (): Permission[] => {
  const list: Permission[] = [
    PermissionsAndroid.PERMISSIONS.CALL_PHONE,
    PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
  ];
  // The answer/decline notification needs this from Android 13.
  if (Number(Platform.Version) >= 33) list.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return list;
};

/** Android development build: DSA as the default phone app, SIM choice, real calls. */
export function createAndroidDialer(native: DsaDialerNative): Dialer {
  return {
    mode: 'native',
    isDefaultDialer: async () => native.isDefaultDialer(),
    requestDefaultDialer: () => native.requestDefaultDialer(),
    openDefaultAppSettings: () =>
      Linking.sendIntent('android.settings.MANAGE_DEFAULT_APPS_SETTINGS'),
    ensurePermissions: async () => {
      const result = await PermissionsAndroid.requestMultiple(permissionsNeeded());
      // Notifications are a nicety (answer button); calling and SIM listing are required.
      return (
        result[PermissionsAndroid.PERMISSIONS.CALL_PHONE] === 'granted' &&
        result[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] === 'granted'
      );
    },
    listSims: () => native.listSims(),
    placeCall: (number, simId) => {
      if (!DIALABLE_NUMBER.test(number)) return Promise.reject(new Error('Not a dialable number'));
      return native.placeCall(number, simId ?? null);
    },
    hangUp: () => native.hangUp(),
    subscribe: (listener) => {
      const subscription = native.addListener('onCallState', listener);
      return () => subscription.remove();
    },
  };
}
