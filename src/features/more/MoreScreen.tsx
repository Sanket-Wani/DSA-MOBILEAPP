import { ChevronRight } from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SIZE } from '@/design/compact';
import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { SETTINGS_ROUTE, isEnabled } from '@/features/modules/registry';
import { useModulesStore } from '@/state/modulesStore';

import { MORE_MODULES } from './modules';

/** More tab: the modules that do not have their own tab (minus any switched off in Settings). */
export function MoreScreen() {
  const router = useRouter();
  const disabled = useModulesStore((s) => s.disabled);
  // Settings is always listed: it is where the switches are.
  const shown = MORE_MODULES.filter(
    (m) => m.route === SETTINGS_ROUTE || isEnabled(disabled, m.route),
  );
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {shown.map(({ route, title, description, Icon }) => (
        <Pressable
          key={route}
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={() => router.push(`/more/${route}` as Href)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.icon}>
            <Icon size={20} color={theme.colors.textPrimary} />
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
          <ChevronRight size={18} color={theme.colors.textTertiary} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
  },
  pressed: { backgroundColor: theme.colors.surfaceMuted },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: SIZE.title + 1, fontWeight: '600', color: theme.colors.textPrimary },
  description: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
});
