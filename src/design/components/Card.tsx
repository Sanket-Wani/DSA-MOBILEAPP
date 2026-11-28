import { StyleSheet, View, type ViewProps } from 'react-native';

import { theme } from '../theme';

export function Card({ style, ...rest }: ViewProps) {
  return <View style={[styles.card, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: theme.borderWidth,
    borderRadius: theme.radius.lg,
    padding: theme.space[4],
    ...theme.shadow.subtle,
  },
});
