import { CircleCheck, CircleX, Clock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { BRAND_BLUE } from './FolderTabs';
import { LOST_CHIPS, tabHeading, type FileTab, type LostChip } from '../tabs';

export type PanelHeaderProps = {
  tab: FileTab;
  chip: LostChip;
  onChip: (c: LostChip) => void;
  /** Number of leads in the tab, shown as a badge. */
  count?: number;
};

/** "<Tab> leads" and, on the Lost tab, the chips that narrow it (Bank Rejected, ...). */
export function PanelHeader({ tab, chip, onChip, count }: PanelHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        {tab === 'completed' ? (
          <CircleCheck size={22} color={BRAND_BLUE} />
        ) : tab === 'lost' ? (
          <CircleX size={22} color={BRAND_BLUE} />
        ) : (
          <Clock size={22} color={BRAND_BLUE} />
        )}
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {tabHeading(tab)}
        </Text>
        {count !== undefined ? (
          <View style={styles.count}>
            <Text style={styles.countText}>{count}</Text>
          </View>
        ) : null}
      </View>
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
  wrap: { gap: theme.space[2], paddingVertical: theme.space[4] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  count: {
    marginLeft: 'auto',
    minWidth: 32,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: '#dbe4f7',
  },
  countText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.textPrimary },
  title: {
    fontSize: 19,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  chip: {
    minHeight: 32,
    paddingHorizontal: theme.space[3],
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  chipOn: { backgroundColor: BRAND_BLUE },
  chipText: { fontSize: theme.fontSize.sm, color: theme.colors.textPrimary, fontWeight: '500' },
  chipTextOn: { color: theme.colors.textInverse, fontWeight: '700' },
});
