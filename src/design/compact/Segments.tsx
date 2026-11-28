import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../components';
import { theme } from '../theme';

import { fieldPalette } from './palette';
import { SIZE } from './size';

export type SegmentsProps<K extends string> = {
  tabs: { key: K; label: string }[];
  active: K;
  onChange: (key: K) => void;
  /** `underline`: Create / View style tabs. `card`: the Dashboard's two card tabs. */
  variant?: 'underline' | 'card';
};

/** Two or three top-level tabs inside a screen (Dashboard cards, Invoices tabs). */
export function Segments<K extends string>({
  tabs,
  active,
  onChange,
  variant = 'underline',
}: SegmentsProps<K>) {
  return (
    <View accessibilityRole="tablist" style={[styles.row, variant === 'card' && styles.cardRow]}>
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.key)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[
              variant === 'card' ? styles.card : styles.tab,
              variant === 'card' && on && styles.cardOn,
              variant === 'underline' && on && styles.tabOn,
            ]}
          >
            <Text style={[styles.text, variant === 'card' && styles.cardText, on && styles.textOn]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingHorizontal: SIZE.pad,
  },
  cardRow: { backgroundColor: 'transparent', borderBottomWidth: 0, gap: 8, paddingTop: SIZE.pad },
  tab: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: fieldPalette.formBar },
  card: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardOn: { borderColor: fieldPalette.formBar, borderWidth: 1.5 },
  text: { fontSize: SIZE.text, color: theme.colors.textSecondary, fontWeight: '500' },
  cardText: { fontSize: SIZE.title },
  textOn: { color: theme.colors.textPrimary, fontWeight: '700' },
});
