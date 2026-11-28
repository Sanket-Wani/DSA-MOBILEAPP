import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { palette } from '../palette';
import { SIZE } from '../layout';
import { NoteText } from './NoteText';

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
    <View style={[styles.box, disabled && styles.boxDisabled]}>
      {/* A hand-drawn tick that runs past the box, as on the web notepad. */}
      {checked ? (
        <Check size={22} color={palette.link} strokeWidth={2.6} style={styles.tick} />
      ) : null}
    </View>
  );
  const caption = text ? (
    <NoteText style={{ color: ink, fontSize: SIZE.text }}>{text}</NoteText>
  ) : null;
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
    borderWidth: 1.6,
    borderColor: palette.link,
    backgroundColor: 'transparent',
    overflow: 'visible',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { position: 'absolute', top: -7, left: 1 },
  boxDisabled: { opacity: 0.5 },
});
