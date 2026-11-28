import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../components';
import { theme } from '../theme';

import { fieldPalette } from './palette';
import { SIZE } from './size';

export type PillsProps<K extends string> = {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  /** Accessible name of the group. */
  label: string;
};

/** A small segmented choice (P&L view: Annual / Quarterly / Monthly; ledger category). */
export function Pills<K extends string>({ options, value, onChange, label }: PillsProps<K>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.key)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.pill, on && styles.on]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface,
  },
  pill: { paddingHorizontal: 12, paddingVertical: 7, minHeight: 32, justifyContent: 'center' },
  on: { backgroundColor: fieldPalette.formBar },
  text: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  textOn: { color: '#ffffff', fontWeight: '700' },
});
