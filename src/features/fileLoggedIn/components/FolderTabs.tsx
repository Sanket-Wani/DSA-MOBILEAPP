import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { FILE_TABS, type FileTab } from '../tabs';

/** Soft blue fill of the idle tabs and the panel. */
export const FOLDER_SURFACE = '#eaeffa';
export const BRAND_BLUE = '#0b4ea2';

/**
 * In-Process / Completed / Lost as text tabs on a baseline: the active one is an outlined box that opens onto the line.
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

export const LINE = '#5b8bd0';

const styles = StyleSheet.create({
  // No baseline of its own: the panel's top outline is the line, and the active tab opens onto it.
  // Above the panel (zIndex), so the active tab can cover the panel's top edge under it.
  row: { flexDirection: 'row', alignItems: 'flex-end', zIndex: 1 },
  tab: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  idle: {},
  on: {
    // 10% larger than the idle tabs: wider, taller (it grows upward from the panel) and bigger text.
    flex: 1.1,
    height: 46 * 1.1,
    borderColor: LINE,
    // Filled like the panel, and lowered 1px over the panel's outline: no seam under the tab.
    borderBottomColor: FOLDER_SURFACE,
    marginBottom: -1,
    // Same fill as the leads panel under it, so the two read as one shape.
    backgroundColor: FOLDER_SURFACE,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  text: { fontSize: theme.fontSize.base, color: theme.colors.textTertiary, fontWeight: '500' },
  textOn: { color: BRAND_BLUE, fontWeight: '700', fontSize: theme.fontSize.base * 1.1 },
});
