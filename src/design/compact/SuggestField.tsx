import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../components';
import { theme } from '../theme';

import { TextField, type TextFieldProps } from './FloatField';
import { SIZE } from './size';

/** The most suggestions shown at once. */
const MAX_SHOWN = 6;

/** The suggestions that contain the typed text (all of them while it is empty), without an exact match. */
export function matchingSuggestions(options: string[], typed: string): string[] {
  const q = typed.trim().toLowerCase();
  const list = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
  return list.filter((o) => o.toLowerCase() !== q).slice(0, MAX_SHOWN);
}

/**
 * A free-text field with a list of suggestions under it (the web's `<input list>`): typing is never
 * limited to the list; tapping a suggestion fills the field.
 */
export function SuggestField({
  options,
  ...field
}: { options: string[] } & Pick<TextFieldProps, 'label' | 'value' | 'onChangeText' | 'maxLength'>) {
  const [open, setOpen] = useState(false);
  const shown = open ? matchingSuggestions(options, field.value ?? '') : [];
  return (
    <View style={styles.wrap}>
      <TextField
        {...field}
        onChangeText={(t) => {
          field.onChangeText?.(t);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {shown.length > 0 ? (
        <View style={styles.menu}>
          {shown.map((o) => (
            <Pressable
              key={o}
              accessibilityRole="button"
              accessibilityLabel={`Use ${o}`}
              onPress={() => {
                field.onChangeText?.(o);
                setOpen(false);
              }}
              style={styles.item}
            >
              <Text style={styles.text}>{o}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  menu: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
  },
  item: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 10 },
  text: { fontSize: SIZE.text, color: theme.colors.textPrimary },
});
