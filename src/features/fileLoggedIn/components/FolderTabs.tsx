import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { FILE_TABS, type FileTab } from '../tabs';

/** Surface shared by the active tab and the panel under it, so they read as one folder. */
export const FOLDER_SURFACE = theme.colors.surfaceMuted;

const ACTIVE_HEIGHT = 52;
const IDLE_HEIGHT = 44;

/**
 * In-Process / Completed / Lost as folder tabs: the active tab is taller and joins the panel
 * below it; the others sit lower on a darker fill.
 */
export function FolderTabs({
  active,
  onChange,
}: {
  active: FileTab;
  onChange: (t: FileTab) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {FILE_TABS.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.key)}
            style={[styles.tab, on ? styles.on : styles.idle]}
          >
            <Text style={[styles.text, on && styles.textOn]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: theme.space[2] },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  idle: {
    height: IDLE_HEIGHT,
    marginBottom: ACTIVE_HEIGHT - IDLE_HEIGHT - 4,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.borderStrong,
  },
  on: {
    height: ACTIVE_HEIGHT,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    backgroundColor: FOLDER_SURFACE,
    // Covers the panel's top edge so the tab and the panel are one shape.
    marginBottom: -1,
  },
  text: { fontSize: theme.fontSize.base, color: theme.colors.textSecondary, fontWeight: '500' },
  textOn: { color: theme.colors.textPrimary, fontWeight: '700' },
});
