/**
 * Design tokens, ported 1:1 from the web app's `src/styles/tokens.css` (audit A12, 05 §7).
 *
 * Names map mechanically from the CSS custom properties: `--color-text-primary` ->
 * `colors.textPrimary`, `--space-4` -> `space[4]`, `--radius-md` -> `radius.md`,
 * `--font-size-base` -> `fontSize.base`, and so on. Pixel values are plain numbers (dp on mobile).
 *
 * `__tests__/design/tokens-parity.test.ts` compares this file against the snapshot of the web file
 * in `tokens.source.css`; `npm run tokens:check` compares that snapshot against the live web repo.
 * Do not edit values here without changing the web source of truth first.
 *
 * Mobile-only additions (touch targets, text sizes for touch) are NOT in this file; they live in
 * `theme.ts` so this file stays an exact mirror.
 */

export const colors = {
  // Core surfaces
  canvas: '#F5F5F5',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8F8F8',
  surfaceMuted: '#F1F1F1',
  surfaceHover: '#F5F5F5',
  surfaceSelected: '#EEEEEE',

  // Text
  textPrimary: '#191919',
  textSecondary: '#666666',
  textTertiary: '#858585',
  textDisabled: '#A3A3A3',
  textInverse: '#FFFFFF',

  // Borders
  border: '#E8E8E8',
  borderStrong: '#DADADA',
  borderFocus: '#777777',

  // Brand/action neutrals
  actionPrimary: '#202020',
  actionPrimaryHover: '#353535',
  actionSecondary: '#FFFFFF',
  actionSecondaryHover: '#F4F4F4',

  // Semantic colors
  success: '#238B57',
  successBg: '#E8F5EC',
  warning: '#B77A13',
  warningBg: '#FFF4D9',
  danger: '#C83C42',
  dangerBg: '#FCEBEC',
  info: '#3978B8',
  infoBg: '#EAF2FB',

  // Focus
  focusRing: 'rgba(55, 55, 55, 0.24)',
} as const;

export const fontFamily = {
  sans: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
} as const;

export const fontSize = { xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 20, '2xl': 24 } as const;

export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;

export const lineHeight = { tight: 1.2, normal: 1.45, relaxed: 1.6 } as const;

export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const radius = { xs: 4, sm: 6, md: 9, lg: 12, xl: 16, pill: 999 } as const;

export const borderWidth = 1;

/** CSS shadow strings as in the web source (React Native equivalents are in `theme.ts`). */
export const shadowCss = {
  none: 'none',
  subtle: '0 1px 2px rgba(0, 0, 0, 0.035)',
  popover: '0 8px 24px rgba(0, 0, 0, 0.10)',
} as const;

export const controlHeight = { sm: 30, md: 36, lg: 40 } as const;
export const iconSize = { sm: 14, md: 16, lg: 18 } as const;
export const avatarSize = { sm: 28, md: 32, lg: 40 } as const;
export const breakpoint = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;
