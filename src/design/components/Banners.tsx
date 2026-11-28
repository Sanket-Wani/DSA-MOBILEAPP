import { WifiOff } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useIsOffline } from '@/lib/network';

import { theme } from '../theme';

import { Text } from './Text';

/** Shown while the device has no connection (audit A17). Read-only offline; no writes queued. */
export function OfflineBanner({ offline }: { offline?: boolean }) {
  const detected = useIsOffline();
  const isOffline = offline ?? detected;
  if (!isOffline) return null;
  return (
    <View
      style={styles.offline}
      accessibilityRole="alert"
      accessible
      accessibilityLabel="You are offline"
    >
      <WifiOff size={theme.iconSize.md} color={theme.colors.warning} />
      <Text variant="caption" style={{ color: theme.colors.warning }}>
        You are offline. Showing the last loaded data where available.
      </Text>
    </View>
  );
}

/** Environment label for non-production builds (audit 16 §7 item 4). */
export function EnvBanner({ env, apiUrl }: { env: string; apiUrl: string }) {
  return (
    <View style={styles.env} accessible accessibilityLabel={`Environment ${env}`}>
      <Text variant="caption" style={{ color: theme.colors.info }} numberOfLines={1}>
        {env.toUpperCase()} · {apiUrl}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[2],
    backgroundColor: theme.colors.warningBg,
  },
  env: {
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[1],
    backgroundColor: theme.colors.infoBg,
  },
});
