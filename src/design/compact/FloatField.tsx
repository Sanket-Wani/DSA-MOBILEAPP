import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

import { fieldPalette as palette } from './palette';
import { SIZE } from './size';
import { appFontStyle } from '@/design/fonts';

/**
 * Outlined field with a floating, notched label (the web's `.nfl-field`): the label sits on the
 * top border. The one text/read-only field used by the entry form.
 */
export function FloatField({
  label,
  children,
}: {
  label: string;
  /** The control (TextInput or a select button). */
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      {children}
      <Text style={styles.label} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
    </View>
  );
}

export type TextFieldProps = Pick<
  TextInputProps,
  | 'value'
  | 'onChangeText'
  | 'maxLength'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'keyboardType'
  | 'onBlur'
  | 'onFocus'
  | 'multiline'
> & {
  label: string;
  readOnly?: boolean;
  /** Less side padding, for narrow cells (invoice table columns). */
  dense?: boolean;
};

export function TextField({ label, readOnly, dense, ...input }: TextFieldProps) {
  return (
    <FloatField label={label}>
      <TextInput
        {...input}
        editable={!readOnly}
        accessibilityLabel={label}
        style={appFontStyle([
          styles.input,
          dense && fieldStyles.dense,
          readOnly && styles.readonly,
        ])}
        placeholderTextColor={theme.colors.textTertiary}
      />
    </FloatField>
  );
}

export const FIELD_HEIGHT = SIZE.field;

export const fieldStyles = StyleSheet.create({
  box: {
    minHeight: FIELD_HEIGHT,
    borderWidth: 1,
    borderColor: palette.fieldBorder,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingTop: 4,
    justifyContent: 'center',
  },
  dense: { paddingHorizontal: 6 },
});

const styles = StyleSheet.create({
  field: { width: '100%' },
  input: {
    ...fieldStyles.box,
    fontSize: SIZE.text,
    color: theme.colors.textPrimary,
  },
  readonly: { backgroundColor: palette.readonlyBg, color: palette.readonlyText },
  label: {
    position: 'absolute',
    top: -7,
    left: 8,
    paddingHorizontal: 4,
    backgroundColor: palette.formBg,
    fontSize: SIZE.label,
    lineHeight: 12,
    color: palette.readonlyText,
  },
});
