import { X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type TextLayoutEvent } from 'react-native';

import { DROP, RULE_HEIGHT, palette } from '../palette';

import { NoteText } from './NoteText';
import { CONTENT_LEFT, CONTENT_RIGHT } from './NoteShell';

/** One ruled line of a notepad panel. Every panel row uses this so the paper rules line up. */
/**
 * For text that may wrap: how many ruled lines it takes. Give the text `lineHeight: RULE_HEIGHT`
 * and `onTextLayout`, and the row `rows`, so every wrapped line sits on its own rule.
 */
export function useRuleLines() {
  const [rows, setRows] = useState(1);
  return {
    rows,
    onTextLayout: (e: TextLayoutEvent) => setRows(Math.max(1, e.nativeEvent.lines.length)),
  };
}

export function RuleRow({
  children,
  last,
  flush,
  rows = 1,
}: {
  children?: ReactNode;
  last?: boolean;
  /** Whole number of ruled lines this row spans. */
  rows?: number;
  /** No padding or gap, so a column divider runs unbroken through consecutive rows. */
  flush?: boolean;
}) {
  return (
    <View
      style={[
        styles.row,
        { height: RULE_HEIGHT * rows },
        flush && styles.flush,
        last && styles.noRule,
      ]}
    >
      {children}
    </View>
  );
}

export function PanelTitle({ children }: { children: string }) {
  return (
    <RuleRow>
      <NoteText accessibilityRole="header" style={styles.title}>
        {children}
      </NoteText>
    </RuleRow>
  );
}

/** Blue text button, e.g. "+ Add query", "+ Add Co-borrower". */
export function LinkButton({
  title,
  onPress,
  compact,
}: {
  title: string;
  onPress: () => void;
  /** A size smaller, for tight columns. */
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      hitSlop={10}
      style={styles.linkWrap}
    >
      <NoteText style={[styles.link, compact && styles.linkCompact]}>{title}</NoteText>
    </Pressable>
  );
}

/** Small x button that removes a row. */
export function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={14}
      style={styles.remove}
    >
      <X size={13} color={palette.link} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    // Full width: the ruled line runs under the margin, the text stays to its right.
    marginLeft: -CONTENT_LEFT,
    marginRight: -CONTENT_RIGHT,
    paddingLeft: CONTENT_LEFT,
    paddingRight: CONTENT_RIGHT,
  },
  noRule: { borderBottomWidth: 0 },
  flush: { gap: 0 },
  title: { fontSize: 15, lineHeight: RULE_HEIGHT, fontWeight: '700', color: palette.ink, ...DROP },
  linkWrap: { minHeight: 28, justifyContent: 'center' },
  linkCompact: { fontSize: 12 },
  link: { fontSize: 13, fontWeight: '700', color: palette.link, ...DROP },
  remove: {
    width: 22,
    height: 22,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
  },
});
