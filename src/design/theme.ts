import { Platform, type TextStyle, type ViewStyle } from 'react-native';

import * as tokens from './tokens';

/**
 * Light theme only (dark mode is deferred, roadmap §7.2). `useTheme()` returns this object; making
 * it a hook keeps call sites unchanged when a dark theme is added later.
 *
 * Mobile-only values live here, not in `tokens.ts`:
 *  - touch targets: 44 pt (iOS) / 48 dp (Android) minimum (audit A12);
 *  - text sizes: the web base is 14 px; body text on mobile uses `fontSize.lg` (16) so inputs and
 *    reading text are comfortable on a phone (audit 05 §6);
 *  - system font (Inter bundling is not done; audit A12 allows the system font).
 */

export const touchTarget = Platform.select({ ios: 44, default: 48 });

export const shadow: { none: ViewStyle; subtle: ViewStyle; popover: ViewStyle } = {
  none: {},
  subtle: {
    shadowColor: '#000000',
    shadowOpacity: 0.035,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  popover: {
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 8,
  },
};

export type TextVariant = 'heading' | 'title' | 'body' | 'bodySmall' | 'label' | 'caption';

export const textVariants: Record<TextVariant, TextStyle> = {
  heading: { fontSize: tokens.fontSize.xl, fontWeight: tokens.fontWeight.semibold, lineHeight: 28 },
  title: { fontSize: tokens.fontSize.lg, fontWeight: tokens.fontWeight.semibold, lineHeight: 22 },
  body: { fontSize: tokens.fontSize.lg, fontWeight: tokens.fontWeight.regular, lineHeight: 23 },
  bodySmall: {
    fontSize: tokens.fontSize.base,
    fontWeight: tokens.fontWeight.regular,
    lineHeight: 20,
  },
  label: { fontSize: tokens.fontSize.md, fontWeight: tokens.fontWeight.medium, lineHeight: 18 },
  caption: { fontSize: tokens.fontSize.sm, fontWeight: tokens.fontWeight.regular, lineHeight: 16 },
};

export const theme = {
  colors: tokens.colors,
  space: tokens.space,
  radius: tokens.radius,
  fontSize: tokens.fontSize,
  fontWeight: tokens.fontWeight,
  borderWidth: tokens.borderWidth,
  iconSize: tokens.iconSize,
  touchTarget,
  shadow,
  textVariants,
} as const;

export type Theme = typeof theme;

export function useTheme(): Theme {
  return theme;
}
