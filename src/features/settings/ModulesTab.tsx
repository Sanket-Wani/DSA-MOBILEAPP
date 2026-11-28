import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SIZE } from '@/design/compact';
import { Button, Text } from '@/design/components';
import { theme } from '@/design/theme';
import {
  MODULE_GROUPS,
  SWITCHABLE_MODULES,
  isEnabled,
  type SwitchableModule,
} from '@/features/modules/registry';
import { setModuleEnabled } from '@/features/modules/switching';
import { dialer } from '@/features/telecalling/dialer';
import { useModulesStore } from '@/state/modulesStore';

/** Switching Telecalling off drops the imported call list, so it asks first. */
const CONFIRM_OFF: Record<string, string> = {
  telecalling:
    'Switching Telecalling off clears the call list you imported. You can import it again later.',
};

/**
 * Settings > Modules: one switch per module. A switched-off module disappears from the tab bar,
 * the Home cards or the More list, cannot be opened (not even from a saved link) and does not load
 * anything. The server's data is never touched; the choice is kept on this phone only.
 */
export function ModulesTab() {
  const insets = useSafeAreaInsets();
  const disabled = useModulesStore((s) => s.disabled);
  const enableAll = useModulesStore((s) => s.enableAll);

  const turnOff = async (m: SwitchableModule) => {
    const result = await setModuleEnabled(m.id, false);
    if (result.ok) return;
    if (result.reason === 'defaultDialer') {
      Alert.alert(
        `Cannot switch off ${m.title}`,
        'DSA is your default phone app, so incoming calls would still go to it. Choose another phone app as the default first, then switch Telecalling off.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open phone settings', onPress: () => void dialer.openDefaultAppSettings() },
        ],
      );
    } else {
      Alert.alert(
        `Cannot switch off ${m.title}`,
        'Could not check whether DSA is your default phone app, so Telecalling was left on.',
        [{ text: 'OK' }],
      );
    }
  };

  const change = (m: SwitchableModule, on: boolean) => {
    if (on) {
      void setModuleEnabled(m.id, true);
      return;
    }
    const warning = CONFIRM_OFF[m.id];
    if (!warning) {
      void turnOff(m);
      return;
    }
    Alert.alert(`Switch off ${m.title}`, warning, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Switch off', style: 'destructive', onPress: () => void turnOff(m) },
    ]);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Modules
        </Text>
        <Text style={styles.subtitle}>
          Switch off the modules you do not need for now. A switched-off module is hidden and does
          not load. Your data is not changed, and the choice is kept on this phone only. Settings is
          always on.
        </Text>
      </View>

      {MODULE_GROUPS.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupTitle}>{group}</Text>
          <View style={styles.card}>
            {SWITCHABLE_MODULES.filter((m) => m.group === group).map((m, i) => {
              const on = isEnabled(disabled, m.id);
              return (
                <View key={m.id} style={[styles.row, i > 0 && styles.rowBorder]}>
                  <View style={styles.text}>
                    <Text style={styles.name}>{m.title}</Text>
                    <Text style={styles.description}>{m.description}</Text>
                  </View>
                  <Switch
                    accessibilityRole="switch"
                    accessibilityLabel={m.title}
                    value={on}
                    onValueChange={(v) => change(m, v)}
                    trackColor={{ true: theme.colors.actionPrimary }}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}

      {disabled.length > 0 ? (
        <Button title="Switch all modules on" variant="secondary" onPress={enableAll} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 4 },
  title: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, lineHeight: 17 },
  group: { gap: 6 },
  groupTitle: {
    fontSize: SIZE.textSmall,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 56 },
  rowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border },
  text: { flex: 1, gap: 2 },
  name: { fontSize: SIZE.title + 1, fontWeight: '600', color: theme.colors.textPrimary },
  description: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
});
