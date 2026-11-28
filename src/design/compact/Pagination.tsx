import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

export type PaginationProps = {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
};

/** Page numbers shown: first, last and the current page +/- 1 (the web's rule). */
export function visiblePages(page: number, totalPages: number): number[] {
  return Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1),
  );
}

/** "Showing a to b of n records" with previous / next and page buttons. Hidden for a single page. */
export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1 && totalItems <= pageSize) return null;
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pages = visiblePages(page, totalPages);

  return (
    <View style={styles.wrap}>
      <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
        Showing{' '}
        <Text variant="caption" style={styles.bold}>
          {start}
        </Text>{' '}
        to{' '}
        <Text variant="caption" style={styles.bold}>
          {end}
        </Text>{' '}
        of{' '}
        <Text variant="caption" style={styles.bold}>
          {totalItems}
        </Text>{' '}
        records
      </Text>
      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous page"
          accessibilityState={{ disabled: page <= 1 }}
          disabled={page <= 1}
          onPress={() => onPageChange(page - 1)}
          style={[styles.button, page <= 1 && styles.off]}
        >
          <ChevronLeft size={16} color={theme.colors.textPrimary} />
        </Pressable>
        {pages.map((p, i) => (
          <View key={p} style={styles.buttons}>
            {i > 0 && p - (pages[i - 1] ?? p) > 1 ? <Text tone="tertiary">…</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Page ${p}`}
              accessibilityState={{ selected: p === page }}
              onPress={() => onPageChange(p)}
              style={[styles.button, p === page && styles.active]}
            >
              <Text variant="label" tone={p === page ? 'inverse' : 'primary'}>
                {p}
              </Text>
            </Pressable>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next page"
          accessibilityState={{ disabled: page >= totalPages }}
          disabled={page >= totalPages}
          onPress={() => onPageChange(page + 1)}
          style={[styles.button, page >= totalPages && styles.off]}
        >
          <ChevronRight size={16} color={theme.colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  button: {
    minWidth: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { backgroundColor: theme.colors.actionPrimary, borderColor: theme.colors.actionPrimary },
  off: { opacity: 0.4 },
  bold: { fontWeight: '600' },
});
