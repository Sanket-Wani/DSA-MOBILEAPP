/**
 * Colours of the File Logged-in screen that are not design tokens: the sticky-note ("notepad")
 * look and the Log in button states. Copied from the web `shell.css` `.nfl-*` rules.
 */
import { fieldPalette } from '@/design/compact/palette';

export const palette = {
  ...fieldPalette,
  // Log in button
  loginRed: '#d23f38',
  loginGreen: '#2f9e57',
  disabled: '#cbd5e1',
  // Notepad
  strip: '#000000',
  paperTop: '#fff9bf',
  paperBottom: '#ffed85',
  rule: 'rgba(176, 142, 40, 0.38)',
  // Navy ink and margin lines, as on the live web notepad (`.nfl-note-*`).
  ink: '#1e3a8a',
  inkSoft: '#1e3a8a',
  link: '#1e3a8a',
  placeholder: 'rgba(30, 58, 138, 0.45)',
  margin: 'rgba(24, 40, 120, 0.85)',
  close: '#facc15',
  dotRed: '#e5484d',
  dotGreen: '#2fb36d',
  submittedText: '#1e3a8a',
  submittedBg: '#ebf6ee',
  submittedBorder: '#acd6b7',
  // Form
  danger: '#dc2626',
  dangerBorder: '#fecaca',
} as const;

/** One ruled line of the notepad panels (the web uses 29 px per row). */
export const RULE_HEIGHT = 34;
export const STRIP_HEIGHT = 25;
