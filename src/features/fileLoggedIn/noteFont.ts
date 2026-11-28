import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/**
 * The notepad is written in Kalam (the web loads it from Google Fonts; SIL OFL, files in
 * `assets/fonts`). Android and iOS pick a custom font by family name, not by weight, so there is
 * one family per weight and `noteTextStyle` maps a weight to its family.
 */
export const NOTE_FONT = { regular: 'Kalam', bold: 'Kalam-Bold' } as const;

let loading: Promise<void> | null = null;

/**
 * Loads the notepad fonts once. Safe to call often. `expo-font` is imported here, not at the top,
 * so a build whose native side lacks it (an older development build) keeps the system font
 * instead of failing when the screen opens.
 */
export function loadNoteFonts(): Promise<void> {
  loading ??= import('expo-font')
    .then((Font) =>
      Font.loadAsync({
        [NOTE_FONT.regular]: require('../../../assets/fonts/Kalam-Regular.ttf') as number,
        [NOTE_FONT.bold]: require('../../../assets/fonts/Kalam-Bold.ttf') as number,
      }),
    )
    .catch(() => {
      loading = null;
    });
  return loading;
}

/**
 * The family for a style's weight (600 and up is bold, as the web's 600 / 700 both use the bold
 * face), with `fontWeight` removed so the platform does not synthesise bold on top of it.
 */
export function noteTextStyle(style?: StyleProp<TextStyle>): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  const weight = Number(flat.fontWeight === 'bold' ? 700 : (flat.fontWeight ?? 400));
  const { fontWeight: _weight, ...rest } = flat;
  return { ...rest, fontFamily: weight >= 600 ? NOTE_FONT.bold : NOTE_FONT.regular };
}
