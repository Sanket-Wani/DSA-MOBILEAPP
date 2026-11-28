import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

/**
 * Expanding green ring behind the connected-call avatar (the web's pulseRing). Native-driver
 * animation, stopped on unmount; render it only when motion is allowed. `maxScale` is how far
 * the ring grows (default 1.9, the web's).
 */
export function PulseRing({ size, maxScale = 1.9 }: { size: number; maxScale?: number }) {
  const [t] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: 2000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);

  return (
    <Animated.View
      testID="pulse-ring"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, maxScale] }) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', backgroundColor: '#10b981' },
});
