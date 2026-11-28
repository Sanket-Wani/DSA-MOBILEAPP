import { useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';

const TAP_SLOP = 10;

/**
 * "Tap anywhere else to close": call `onOutside` when a tap (not a scroll or drag) ends outside
 * the areas marked with `insideProps`. Touch events bubble from the touched element up, so an
 * inside area marks the tap first and the root handler then ignores it.
 *
 * Put `rootProps` on the screen's scroll view and `insideProps` on each area that must not close
 * it (the form, the toolbar, the edited card).
 */
export function useOutsideTap(active: boolean, onOutside: () => void) {
  const inside = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const rootProps = {
    onTouchStart: (e: GestureResponderEvent) => {
      inside.current = false; // every touch starts fresh
      start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    },
    onTouchEnd: (e: GestureResponderEvent) => {
      const from = start.current;
      const isTap =
        from !== null &&
        Math.abs(e.nativeEvent.pageX - from.x) < TAP_SLOP &&
        Math.abs(e.nativeEvent.pageY - from.y) < TAP_SLOP;
      if (active && isTap && !inside.current) onOutside();
      inside.current = false;
      start.current = null;
    },
  };
  const insideProps = {
    onTouchEnd: () => {
      inside.current = true;
    },
  };
  return { rootProps, insideProps };
}

type Tap = ReturnType<typeof useOutsideTap>;

/** Several independent "tap outside" behaviours on one scroll view (each keeps its own inside areas). */
export function combineTaps(...taps: Tap[]) {
  return {
    rootProps: {
      onTouchStart: (e: GestureResponderEvent) => taps.forEach((t) => t.rootProps.onTouchStart(e)),
      onTouchEnd: (e: GestureResponderEvent) => taps.forEach((t) => t.rootProps.onTouchEnd(e)),
    },
  };
}

/** Marks an area as inside several behaviours at once. */
export const insideAll = (...taps: Tap[]) => ({
  onTouchEnd: () => taps.forEach((t) => t.insideProps.onTouchEnd()),
});
