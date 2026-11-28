import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { palette } from '../palette';

/** Small grey pill with a count ("8", "1 call"). Shared by the queue title and the history card. */
export function CountPill({
  label,
  accessibilityLabel,
}: {
  label: string;
  accessibilityLabel?: string;
}) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={accessibilityLabel ?? label}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    backgroundColor: palette.slate100,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  text: { color: palette.slate600, fontSize: 12, lineHeight: 16, fontWeight: '700' },
});
