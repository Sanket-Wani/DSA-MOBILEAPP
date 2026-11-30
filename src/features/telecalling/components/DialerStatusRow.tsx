import { PhoneCall } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { cardStyle } from '../cardStyle';
import type { Dialer } from '../dialer';
import { hitSlopFor } from '../layout';
import { palette } from '../palette';

/**
 * Whether DSA is the phone's default calling app, with the button to make it the default (shown
 * only while it is not). Shown only where
 * that concept exists (the Android development build). It re-checks when the app comes back to
 * the foreground, since the user may have changed the default in Android settings.
 */
export function DialerStatusRow({ dialer }: { dialer: Dialer }) {
  const native = dialer.mode === 'native';
  const [isDefault, setIsDefault] = useState<boolean | null>(null);

  const refresh = useCallback(() => {
    dialer
      .isDefaultDialer()
      .then(setIsDefault)
      .catch(() => setIsDefault(null));
  }, [dialer]);

  useEffect(() => {
    if (!native) return;
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [native, refresh]);

  // Once DSA is the default phone app there is nothing to say or do here: the row is not shown.
  if (!native || isDefault === null || isDefault) return null;

  const onPress = () => {
    void dialer.requestDefaultDialer().then(refresh, refresh);
  };

  return (
    <View style={[cardStyle.surface, styles.row]}>
      <View style={[styles.icon, styles.iconOff]}>
        <PhoneCall size={18} color={palette.slate500} />
      </View>
      <Text style={styles.text}>Set DSA as your phone app to place calls</Text>
      <Pressable
        onPress={onPress}
        hitSlop={hitSlopFor(88, 32)}
        accessibilityRole="button"
        accessibilityLabel="Set DSA as default phone app"
        style={styles.button}
      >
        <Text style={styles.buttonText}>Set default</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconOff: { backgroundColor: palette.slate100 },
  text: { flex: 1, color: palette.slate700, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  button: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.slate100,
  },
  buttonText: { color: palette.slate900, fontSize: 13, lineHeight: 18, fontWeight: '700' },
});
