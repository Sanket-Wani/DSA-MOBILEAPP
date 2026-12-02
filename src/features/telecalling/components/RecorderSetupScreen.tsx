import { ScrollView, StyleSheet } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { recorder as defaultRecorder, type Recorder } from '../recording';
import { RecorderSetupCard } from './RecorderSetupCard';

/**
 * Hidden call-recording setup screen (MOD-REC M1). Reached only by the deep link
 * `dsa://recorder-setup`; nothing in the app links to it. Reuses the setup card, which draws
 * nothing where the recorder cannot exist, so a plain line says so instead.
 */
export function RecorderSetupScreen({ recorder = defaultRecorder }: { recorder?: Recorder } = {}) {
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {recorder.mode === 'unavailable' ? (
        <Text>Call recording is not available on this device.</Text>
      ) : (
        <RecorderSetupCard recorder={recorder} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: 16, gap: 12 },
});
