import { Inbox } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { theme } from '../theme';

import { Button } from './Button';
import { Text } from './Text';

export type EmptyStateProps = {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ title, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={message ? `${title}. ${message}` : title}
    >
      <Inbox size={32} color={theme.colors.textTertiary} />
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodySmall" tone="secondary" style={styles.center}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} variant="secondary" onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: theme.space[3], padding: theme.space[8] },
  center: { textAlign: 'center' },
});
