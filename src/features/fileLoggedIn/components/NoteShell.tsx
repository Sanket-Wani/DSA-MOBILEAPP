import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { STRIP_HEIGHT, palette } from '../palette';

import { NoteText } from './NoteText';

/** Where the text starts: right of the two navy margin lines (the web's is 62 px of 432). */
export const CONTENT_LEFT = 48;
export const CONTENT_RIGHT = 12;
const MARGIN_LINES = [34, 38];

/**
 * The sticky-note frame shared by the Log in and Disbursement notes, as on the web: a black strip
 * with a yellow close button over yellow ruled paper with two navy margin lines and a folded
 * corner. Children sit to the right of the margin; `RuleRow` lines run the full width.
 */
export function NoteShell({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <View accessibilityLabel={label} style={styles.note}>
      <View style={styles.strip}>
        {onClose ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close notepad"
            onPress={onClose}
            hitSlop={12}
            style={styles.close}
          >
            <X size={14} strokeWidth={3} color={palette.close} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.paper}>
        {MARGIN_LINES.map((x) => (
          <View key={x} pointerEvents="none" style={[styles.margin, { left: x }]} />
        ))}
        <View pointerEvents="none" style={styles.fold} />
        <View style={styles.content}>{children}</View>
      </View>
    </View>
  );
}

/** The section's name in handwriting, with the paper's double rule under it (web `.nfl-note-heading`). */
export function NoteHeading({ children }: { children: string }) {
  return (
    <View style={styles.headingBand}>
      <NoteText accessibilityRole="header" style={styles.heading}>
        {children}
      </NoteText>
      <View style={styles.rule} />
      <View style={[styles.rule, styles.rule2]} />
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    borderRadius: 2,
    boxShadow: '0 4px 6px rgba(120, 90, 10, 0.25)',
  },
  strip: { height: STRIP_HEIGHT, backgroundColor: palette.strip, alignItems: 'flex-end' },
  close: {
    width: STRIP_HEIGHT,
    height: STRIP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paper: {
    overflow: 'hidden',
    backgroundImage: `linear-gradient(135deg, ${palette.paperTop} 0%, ${palette.paperBottom} 100%)`,
  },
  margin: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: palette.margin },
  // The folded corner: a right-angled triangle (top-right corner square) at the bottom left.
  fold: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 0,
    height: 0,
    borderTopWidth: 28,
    borderLeftWidth: 28,
    borderTopColor: '#f0b93a',
    borderLeftColor: 'transparent',
  },
  content: { paddingLeft: CONTENT_LEFT, paddingRight: CONTENT_RIGHT, paddingBottom: 14 },
  headingBand: {
    marginLeft: -CONTENT_LEFT,
    marginRight: -CONTENT_RIGHT,
    paddingTop: 10,
    paddingLeft: 42,
  },
  // The paper's double rule under the heading, full width.
  rule: { height: 1, backgroundColor: palette.margin, marginTop: 4 },
  rule2: { marginTop: 3 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
});
