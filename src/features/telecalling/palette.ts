/**
 * Colours of the Telecalling screen, taken from the web screen's inline styles (the reference
 * screenshots). The web does not route these through design tokens (audit 05 §5.4), so they are
 * kept together here instead of being scattered through the components. Values shared with the
 * design system (surface, borders, text) come from `@/design/tokens` where the web used them.
 */
export const palette = {
  // Slate neutrals
  slate900: '#0f172a',
  slate800: '#1e293b',
  slate700: '#334155',
  slate600: '#475569',
  slate500: '#64748b',
  slate400: '#94a3b8',
  slate300: '#cbd5e1',
  slate200: '#e2e8f0',
  slate100: '#f1f5f9',
  slate50: '#f8fafc',
  stripe: '#fafafa',

  // Calling
  green600: '#16a34a',
  green700: '#15803d',
  green50: '#f0fdf4',
  greenDot: '#dcfce7',
  greenText: '#166534',
  greenBorder: '#bbf7d0',
  emerald600: '#059669',
  emerald500: '#10b981',
  emerald400: '#34d399',
  amber500: '#f59e0b',
  amber400: '#fbbf24',
  red700: '#991b1b',
  red600: '#dc2626',
  red500: '#ef4444',
  red50: '#fef2f2',
  redBorder: '#fecaca',

  // Avatars and pills
  indigoBg: '#e0e7ff',
  indigoText: '#4338ca',
  blueBg: '#dbeafe',
  blueText: '#1d4ed8',
  blueOutline: '#bfdbfe',
  sky600: '#0284c7',
  sky400: '#38bdf8',

  // Dialer toggles (on state): foreground, background, border
  speakerOn: { fg: '#60a5fa', bg: '#1e3a8a', border: '#3b82f6' },
  muteOn: { fg: '#f87171', bg: '#450a0a', border: '#ef4444' },
  recordOn: { fg: '#f87171', bg: '#450a0a', border: '#ef4444' },
  keypadOn: { fg: '#2dd4bf', bg: '#042f2e', border: '#14b8a6' },
  keyBg: '#334155',
  keyBorder: '#475569',
} as const;
