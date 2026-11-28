import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { LOST_CHIPS, tabHeading, type FileTab, type LostChip } from '../tabs';

export type PanelHeaderProps = {
  tab: FileTab;
  chip: LostChip;
  onChip: (c: LostChip) => void;
};

/** "<Tab> leads" and, on the Lost tab, the chips that narrow it (Bank Rejected, ...). */
export function PanelHeader({ tab, chip, onChip }: PanelHeaderProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {tabHeading(tab)}
      </Text>
      {tab === 'lost' ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Lost reason" style={styles.chips}>
          {LOST_CHIPS.map((c) => {
            const on = c.key === chip;
            return (
              <Pressable
                key={c.key}
                accessibilityRole="radio"
                accessibilityLabel={c.label}
                accessibilityState={{ checked: on }}
                onPress={() => onChip(c.key)}
                hitSlop={{ top: 8, bottom: 8 }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.space[2] },
  title: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  chip: {
    minHeight: 32,
    paddingHorizontal: theme.space[3],
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.borderStrong,
  },
  chipOn: { backgroundColor: theme.colors.actionPrimary },
  chipText: { fontSize: theme.fontSize.sm, color: theme.colors.textPrimary, fontWeight: '500' },
  chipTextOn: { color: theme.colors.textInverse, fontWeight: '700' },
});
