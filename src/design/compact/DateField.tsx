import { useState } from 'react';

import { parseDateInput, toInputDate } from '@/lib/dateInput';

import { TextField, type TextFieldProps } from './FloatField';

export type DateFieldProps = {
  label: string;
  /** Stored value, `yyyy-mm-dd` or ''. */
  value: string;
  /** Called with `yyyy-mm-dd` when the typed text is a real date, or '' when it is blank / invalid. */
  onChange: (iso: string) => void;
  readOnly?: boolean;
} & Pick<TextFieldProps, 'autoCorrect'>;

/**
 * A date typed as dd/mm/yyyy (no date-picker library is approved). The text stays as typed while
 * editing; the stored value is only ever a valid `yyyy-mm-dd` or empty.
 */
export function DateField({ label, value, onChange, readOnly }: DateFieldProps) {
  const [text, setText] = useState(toInputDate(value));
  return (
    <TextField
      label={label}
      readOnly={!!readOnly}
      value={readOnly ? toInputDate(value) : text}
      onChangeText={(t) => {
        setText(t);
        onChange(parseDateInput(t) ?? '');
      }}
    />
  );
}
