import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '../components';
import { theme } from '../theme';

import { SIZE } from './size';

export type Column<T> = {
  key: string;
  title: string;
  width: number;
  /** Right-align the cell (amounts). */
  right?: boolean;
  render: (row: T) => ReactNode;
};

export type ScrollTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowPress?: (row: T) => void;
  rowAccessibilityLabel?: (row: T) => string;
  /** Extra style per row (status tint and left bar). */
  rowStyle?: (row: T) => ViewStyle;
};

/**
 * The web's data tables on a phone: a header and rows whose columns keep their web widths, in a
 * horizontally scrolling area. Used by View Invoices and Accounts.
 */
export function ScrollTable<T>({
  columns,
  rows,
  rowKey,
  onRowPress,
  rowAccessibilityLabel,
  rowStyle,
}: ScrollTableProps<T>) {
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator>
        <View style={{ width: total }}>
          <View style={styles.head}>
            {columns.map((c) => (
              <View key={c.key} style={[styles.cell, { width: c.width }]}>
                <Text style={[styles.headText, c.right && styles.right]}>{c.title}</Text>
              </View>
            ))}
          </View>
          {rows.map((row) => {
            const cells = columns.map((c) => (
              <View
                key={c.key}
                style={[styles.cell, { width: c.width }, c.right && styles.cellRight]}
              >
                {c.render(row)}
              </View>
            ));
            return onRowPress ? (
              <Pressable
                key={rowKey(row)}
                accessibilityRole="button"
                {...(rowAccessibilityLabel
                  ? { accessibilityLabel: rowAccessibilityLabel(row) }
                  : {})}
                onPress={() => onRowPress(row)}
                style={({ pressed }) => [styles.row, rowStyle?.(row), pressed && styles.pressed]}
              >
                {cells}
              </Pressable>
            ) : (
              <View key={rowKey(row)} style={[styles.row, rowStyle?.(row)]}>
                {cells}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headText: { fontSize: SIZE.textSmall, fontWeight: '700', color: theme.colors.textSecondary },
  right: { textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pressed: { opacity: 0.7 },
  cell: { paddingHorizontal: 10, paddingVertical: 9, justifyContent: 'center' },
  cellRight: { alignItems: 'flex-end' },
});
