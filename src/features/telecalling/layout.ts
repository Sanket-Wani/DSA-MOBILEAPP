import { Platform, type Insets } from 'react-native';

import { touchTarget } from '@/design/theme';

/** Gap between two lead cards. */
export const CARD_GAP = 8;

/** Fixed height of one lead card plus its gap, so the list can be windowed. */
export const ROW_HEIGHT = 76 + CARD_GAP;

/** Height the queue list may use before it scrolls inside the screen. */
export const QUEUE_MAX_HEIGHT = 480;

/** Rows rendered beyond the visible range, on each side. */
export const OVERSCAN = 6;

/**
 * Hit slop that grows a control of the given size to the platform touch minimum (44 pt on iOS,
 * 48 dp on Android) without changing how it looks.
 */
export function hitSlopFor(width: number, height: number): Insets {
  const min = touchTarget;
  const x = Math.max(0, Math.ceil((min - width) / 2));
  const y = Math.max(0, Math.ceil((min - height) / 2));
  return { top: y, bottom: y, left: x, right: x };
}

/** Monospace face used for phone numbers and timers (the web uses `monospace`). */
export const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export interface WindowRange {
  start: number;
  end: number;
}

/**
 * Which rows of a fixed-height list to render for a scroll offset. `end` is exclusive. Rows
 * outside the range are replaced by spacers, so a very long uploaded file stays fast.
 */
export function visibleRange(
  offsetY: number,
  viewportHeight: number,
  rowHeight: number,
  count: number,
  overscan: number,
): WindowRange {
  if (count <= 0) return { start: 0, end: 0 };
  // Keep the offset inside the content, so a stale offset after the list shrinks (a new search,
  // a filter) still renders the last rows instead of an empty window.
  const maxOffset = Math.max(0, count * rowHeight - viewportHeight);
  const offset = Math.min(Math.max(0, offsetY), maxOffset);
  const first = Math.floor(offset / rowHeight);
  const last = Math.ceil((offset + viewportHeight) / rowHeight);
  return {
    start: Math.max(0, first - overscan),
    end: Math.min(count, last + overscan),
  };
}
