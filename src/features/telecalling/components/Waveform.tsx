import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { palette } from '../palette';
import type { CallStatus } from '../types';

const DEFAULT_COUNT = 32;
const DEFAULT_BAR_WIDTH = 3;
const DEFAULT_GAP = 3;
const DEFAULT_MAX_HEIGHT = 38;
const MIN_HEIGHT = 6;
// Per-bar timing from the web's waveBar animation (12 values repeated across the bars).
const DELAYS = [0.1, 0.4, 0.2, 0.6, 0.3, 0.5, 0.7, 0.2, 0.4, 0.8, 0.3, 0.5];
const DURATIONS = [0.8, 0.9, 0.7, 1.1, 0.85, 1.0, 0.75, 0.95, 0.8, 1.05, 0.9, 0.75];

interface AnimatedBarProps {
  index: number;
  barWidth: number;
  maxHeight: number;
}

/** One connected-call bar: height 6 -> max and opacity .35 -> 1, looping (native driver). */
function AnimatedBar({ index, barWidth, maxHeight }: AnimatedBarProps) {
  const [t] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const duration = (DURATIONS[index % 12] ?? 0.9) * 1000;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    const timer = setTimeout(() => loop.start(), (DELAYS[index % 12] ?? 0) * 1000);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [t, index]);

  return (
    <Animated.View
      testID="wave-bar-animated"
      style={[
        styles.bar,
        {
          width: barWidth,
          height: maxHeight,
          backgroundColor: palette.emerald500,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
          transform: [
            {
              scaleY: t.interpolate({
                inputRange: [0, 1],
                outputRange: [MIN_HEIGHT / maxHeight, 1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

export interface WaveformProps {
  status: CallStatus;
  muted: boolean;
  reducedMotion: boolean;
  /** Number of bars (default 32, the web's). */
  count?: number;
  barWidth?: number;
  gap?: number;
  /** Tallest bar height in dp. */
  maxHeight?: number;
}

/**
 * Audio waveform of the dialer. Dialing: short amber bars. Connected: green bars that animate.
 * Muted: flat grey bars. With reduced motion on, connected bars are static. Purely decorative,
 * so it is hidden from screen readers.
 */
export function Waveform({
  status,
  muted,
  reducedMotion,
  count = DEFAULT_COUNT,
  barWidth = DEFAULT_BAR_WIDTH,
  gap = DEFAULT_GAP,
  maxHeight = DEFAULT_MAX_HEIGHT,
}: WaveformProps) {
  const animated = status === 'connected' && !muted && !reducedMotion;

  return (
    <View
      style={[styles.wrap, { gap, height: maxHeight }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, i) =>
        animated ? (
          <AnimatedBar key={i} index={i} barWidth={barWidth} maxHeight={maxHeight} />
        ) : (
          <View
            key={i}
            style={[
              styles.bar,
              {
                width: barWidth,
                backgroundColor: muted
                  ? palette.slate500
                  : status === 'connected'
                    ? palette.emerald500
                    : palette.amber500,
                height: muted ? 4 : status === 'connected' ? 18 : MIN_HEIGHT,
              },
            ]}
          />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  bar: { borderRadius: 3 },
});
