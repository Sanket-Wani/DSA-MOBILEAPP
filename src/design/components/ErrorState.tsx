import { TriangleExclamationPoint } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { toAppError } from '@/api/errors';

import { theme } from '../theme';

import { Button } from './Button';
import { Text } from './Text';

export type ErrorStateProps = {
  error: unknown;
  onRetry?: () => void;
  title?: string;
};

/**
 * Standard error display. The message always comes from `AppError`, so raw server text for 5xx
 * responses is never shown (audit R-18).
 */
export function ErrorState({ error, onRetry, title = 'Something went wrong' }: ErrorStateProps) {
  const appError = toAppError(error);
  return (
    <View style={styles.container} accessibilityRole="alert">
      <TriangleExclamationPoint size={32} color={theme.colors.danger} />
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      <Text variant="bodySmall" tone="secondary" style={styles.center}>
        {appError.message}
      </Text>
      {appError.details?.map((detail) => (
        <Text key={detail} variant="caption" tone="secondary" style={styles.center}>
          {detail}
        </Text>
      ))}
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: theme.space[3], padding: theme.space[8] },
  center: { textAlign: 'center' },
});
