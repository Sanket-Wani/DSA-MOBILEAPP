import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';

import { theme } from '../theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
};

/** Pulsing placeholder block for loading states. Hidden from screen readers (the parent labels). */
export function Skeleton({ width = '100%', height = 16 }: SkeletonProps) {
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.block, { width, height, opacity }]}
    />
  );
}

/** A list of skeleton rows. */
export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <View
      accessible
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      style={styles.list}
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="90%" height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.sm },
  list: { gap: theme.space[2], padding: theme.space[4] },
  row: { gap: theme.space[2], paddingVertical: theme.space[2] },
});
