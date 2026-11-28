import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RULE_HEIGHT, palette } from '../palette';

import { NoteText } from './NoteText';
import { CONTENT_LEFT, CONTENT_RIGHT } from './NoteShell';

/** One ruled line of a notepad panel. Every panel row uses this so the paper rules line up. */
export function RuleRow({ children, last }: { children?: ReactNode; last?: boolean }) {
  return <View style={[styles.row, last && styles.noRule]}>{children}</View>;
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
export function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      hitSlop={10}
      style={styles.linkWrap}
    >
      <NoteText style={styles.link}>{title}</NoteText>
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

/** The green "Submitted" tag. */
export function SubmittedTag() {
  return (
    <View style={styles.tag}>
      <NoteText style={styles.tagText}>Submitted</NoteText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: RULE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: palette.rule,
    paddingVertical: 2,
    // Full width: the ruled line runs under the margin, the text stays to its right.
    marginLeft: -CONTENT_LEFT,
    marginRight: -CONTENT_RIGHT,
    paddingLeft: CONTENT_LEFT,
    paddingRight: CONTENT_RIGHT,
  },
  noRule: { borderBottomWidth: 0 },
  title: { fontSize: 13, fontWeight: '700', color: palette.ink },
  linkWrap: { minHeight: 28, justifyContent: 'center' },
  link: { fontSize: 12, fontWeight: '600', color: palette.link },
  remove: {
    width: 22,
    height: 22,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
  },
  tag: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.submittedBorder,
    backgroundColor: palette.submittedBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: { fontSize: 10, fontWeight: '600', color: palette.submittedText },
});
