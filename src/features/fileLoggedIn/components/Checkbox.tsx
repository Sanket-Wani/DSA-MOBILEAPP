import Svg, { Path } from 'react-native-svg';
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
  /** Colour of the box and tick once ticked (green for "submitted" items). */
  checkedColor?: string;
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
  checkedColor = palette.link,
}: CheckboxProps) {
  const color = checked ? checkedColor : palette.link;
  const box = (
    <View style={[styles.box, disabled && styles.boxDisabled]}>
      {/* The hand-drawn box: a thick rounded square that opens at the top right when ticked, with a
          brush-stroke tick that sweeps out past it. */}
      <Svg width={26} height={26} viewBox="0 0 100 100">
        <Path
          d={checked ? BOX_OPEN : BOX_CLOSED}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {checked ? <Path d={TICK} fill={color} /> : null}
      </Svg>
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

const BOX_CLOSED =
  'M 20 24 H 66 Q 77 24 77 35 V 80 Q 77 91 66 91 H 20 Q 9 91 9 80 V 35 Q 9 24 20 24 Z';
const BOX_OPEN = 'M 56 24 H 20 Q 9 24 9 35 V 80 Q 9 91 20 91 H 66 Q 77 91 77 80 V 48';
const TICK =
  'M 25 52 C 29 45, 38 46, 42 58 C 56 38, 74 17, 94 4 C 83 28, 67 55, 49 82 C 47 85, 42 85, 40 82 C 36 72, 30 62, 25 52 Z';

const styles = StyleSheet.create({
  // Dropped a little so the box sits on the ruled line with the text beside it.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 28,
    transform: [{ translateY: 3 }],
  },
  box: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  boxDisabled: { opacity: 0.5 },
});
