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
  panel: 'rgba(226, 190, 70, 0.30)',
  panelEdge: 'rgba(146, 112, 12, 0.5)',
  ink: '#2b1a02',
  inkSoft: '#5a430c',
  link: '#1e3a8a',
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
