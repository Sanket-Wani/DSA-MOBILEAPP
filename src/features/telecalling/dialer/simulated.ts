import type { Dialer } from './types';

/** No telephony: used in Expo Go and tests. The MOD-TC simulated call runs as before. */
export const simulatedDialer: Dialer = {
  mode: 'simulated',
  isDefaultDialer: async () => true,
  requestDefaultDialer: async () => true,
  openDefaultAppSettings: async () => undefined,
  ensurePermissions: async () => true,
  listSims: async () => [],
  placeCall: async () => undefined,
  hangUp: () => undefined,
  subscribe: () => () => undefined,
};
