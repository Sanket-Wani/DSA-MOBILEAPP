import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { palette } from '../palette';
import { SIZE } from '../layout';

export type CheckboxProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Visible text. When omitted, pass `label` for screen readers. */
  text?: string;
  label?: string;
  disabled?: boolean;
  /** Text goes before the box (the web's "Completed" / "Login complete" rows). */
  labelFirst?: boolean;
  ink?: string;
};

/** The one tick box used by every checklist on the screen (documents, queries, Completed). */
export function Checkbox({
  checked,
  onChange,
  text,
  label,
  disabled,
  labelFirst,
  ink = palette.ink,
}: CheckboxProps) {
  const box = (
    <View style={[styles.box, checked && styles.boxOn, disabled && styles.boxDisabled]}>
      {checked ? <Check size={12} color="#ffffff" strokeWidth={3} /> : null}
    </View>
  );
  const caption = text ? <Text style={{ color: ink, fontSize: SIZE.text }}>{text}</Text> : null;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label ?? text}
      accessibilityState={{ checked, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      hitSlop={8}
      style={styles.row}
    >
      {labelFirst ? caption : null}
      {box}
      {labelFirst ? null : caption}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  box: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: palette.link,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: palette.link },
  boxDisabled: { opacity: 0.5 },
});
