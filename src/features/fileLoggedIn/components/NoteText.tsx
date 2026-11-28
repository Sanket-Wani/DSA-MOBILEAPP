import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { noteTextStyle } from '../noteFont';
import { palette } from '../palette';

/** Text on the notepad: Kalam handwriting in navy ink. */
export function NoteText({ style, ...rest }: TextProps) {
  return <RNText style={[{ color: palette.ink }, noteTextStyle(style)]} {...rest} />;
}

/** Input on the notepad: the same handwriting and ink. */
export function NoteInput({ style, ...rest }: TextInputProps) {
  return (
    <RNTextInput
      placeholderTextColor={palette.placeholder}
      style={[{ color: palette.ink }, noteTextStyle(style)]}
      {...rest}
    />
  );
}
