import { StyleSheet, View } from 'react-native';

import { theme } from '@/design/theme';
import { FileLoggedInScreen } from '@/features/fileLoggedIn/FileLoggedInScreen';
import { useModulesStore } from '@/state/modulesStore';

/**
 * Home: the File Logged-in screen. (The Accounts card was removed on the owner's instruction,
 * 2026-11-29, so there is nothing to switch between.)
 */
export function DashboardScreen() {
  // A card switched off and on again starts fresh (see `resets` in the store).
  const filesResets = useModulesStore((s) => s.resets.files ?? 0);
  return (
    <View style={styles.root}>
      <FileLoggedInScreen key={filesResets} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: theme.colors.canvas } });
