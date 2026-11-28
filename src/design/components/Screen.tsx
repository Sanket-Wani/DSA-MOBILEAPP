import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '../theme';

import { Text } from './Text';

export type ScreenProps = {
  title?: string;
  children: ReactNode;
  /** Render children in a ScrollView (default). Pass false for screens with their own list. */
  scroll?: boolean;
};

/** Standard screen container: canvas background, safe-area padding, optional title. */
export function Screen({ title, children, scroll = true }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const content = (
    <>
      {title ? (
        <Text variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      {children}
    </>
  );

  if (!scroll) {
    return <View style={[styles.root, { paddingBottom: insets.bottom }]}>{content}</View>;
  }
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + theme.space[4] }]}
    >
      {content}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  scroll: { padding: theme.space[4], gap: theme.space[4] },
  title: { padding: theme.space[4] },
});
