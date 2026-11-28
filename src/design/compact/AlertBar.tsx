import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

/** Success / danger banner with a Dismiss button (the web's `.alert`). */
export function AlertBar({
  tone,
  message,
  onDismiss,
}: {
  tone: 'success' | 'danger';
  message: string;
  onDismiss?: () => void;
}) {
  const ok = tone === 'success';
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.bar,
        {
          backgroundColor: ok ? theme.colors.successBg : theme.colors.dangerBg,
          borderColor: ok ? theme.colors.success : theme.colors.danger,
        },
      ]}
    >
      <Text style={styles.text}>{message}</Text>
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onDismiss}
          hitSlop={10}
        >
          <Text tone={ok ? 'success' : 'danger'} style={{ fontSize: 12, fontWeight: '600' }}>
            Dismiss
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
  },
  text: { flex: 1, fontSize: 12.5 },
});
