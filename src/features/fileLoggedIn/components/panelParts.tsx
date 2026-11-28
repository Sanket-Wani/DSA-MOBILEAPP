import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/design/components';

import { RULE_HEIGHT, palette } from '../palette';

/** One ruled line of a notepad panel. Every panel row uses this so the paper rules line up. */
export function RuleRow({ children, last }: { children?: ReactNode; last?: boolean }) {
  return <View style={[styles.row, last && styles.noRule]}>{children}</View>;
}

export function PanelTitle({ children }: { children: string }) {
  return (
    <RuleRow>
      <Text accessibilityRole="header" style={styles.title}>
        {children}
      </Text>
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
      <Text style={styles.link}>{title}</Text>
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
      <Text style={styles.tagText}>Submitted</Text>
    </View>
  );
}

/** Labelled amount row (Indian grouping while typing). */
export function AmountInput({
  label,
  value,
  onChangeText,
  disabled,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  disabled?: boolean;
}) {
  return (
    <RuleRow>
      <View style={styles.amount}>
        <Text style={styles.amountLabel}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          value={value}
          editable={!disabled}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          placeholder="Enter amount"
          placeholderTextColor="rgba(43,26,2,0.45)"
          style={styles.amountInput}
        />
      </View>
    </RuleRow>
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
  amount: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountLabel: { fontSize: 12, color: palette.ink },
  amountInput: {
    flex: 1,
    minHeight: 36,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
    fontSize: 13,
    color: palette.ink,
    paddingVertical: 2,
  },
});
