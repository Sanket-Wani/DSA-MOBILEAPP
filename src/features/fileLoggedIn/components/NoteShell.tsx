import { X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RULE_HEIGHT, STRIP_HEIGHT, palette } from '../palette';

import { NoteText } from './NoteText';

/** Where the text starts: right of the two navy margin lines (the web's is 62 px of 432). */
export const CONTENT_LEFT = 48;
export const CONTENT_RIGHT = 12;
const MARGIN_LINES = [34, 38];
/** The heading band at the top (the title) is plain paper: the ruled lines start below it. */
const HEADING_HEIGHT = RULE_HEIGHT * 2;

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
  // The paper's ruled lines: one every RULE_HEIGHT from the top, edge to edge, whatever the
  // content's height. Every row of the note is a whole number of these, so contents sit on them.
  const [paperHeight, setPaperHeight] = useState(0);
  const lines = Math.max(0, Math.floor((paperHeight - HEADING_HEIGHT) / RULE_HEIGHT));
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
            <X size={15} strokeWidth={3} color={palette.close} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.paper} onLayout={(e) => setPaperHeight(e.nativeEvent.layout.height)}>
        {Array.from({ length: lines }, (_, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[styles.ruled, { top: HEADING_HEIGHT + (i + 1) * RULE_HEIGHT - 1 }]}
          />
        ))}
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
  ruled: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: palette.rule },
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
  // A whole last line below the content, so the paper ends on a rule.
  content: { paddingLeft: CONTENT_LEFT, paddingRight: CONTENT_RIGHT, paddingBottom: RULE_HEIGHT },
  // Two ruled lines tall: the heading sits on the second.
  headingBand: {
    height: HEADING_HEIGHT,
    justifyContent: 'flex-end',
    paddingBottom: 6,
    marginLeft: -CONTENT_LEFT,
    marginRight: -CONTENT_RIGHT,
    paddingLeft: 42,
  },
  // The paper's double rule under the heading, full width.
  // The navy double rule at the foot of the heading (the first one is the paper's own line).
  rule: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: palette.margin,
  },
  rule2: { bottom: -4 },
  heading: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
});
