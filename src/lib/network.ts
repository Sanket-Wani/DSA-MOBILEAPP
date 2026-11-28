import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/**
 * Connectivity awareness for the offline banner (audit A17). `isInternetReachable` can be `null`
 * while unknown; only an explicit `false` counts as offline so the banner never flashes at startup.
 */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setOffline(state.isConnected === false || state.isInternetReachable === false);
    });
  }, []);

  return offline;
}
