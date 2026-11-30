import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/**
 * The app font is Poppins (SIL OFL, files in `assets/fonts`). Android and iOS pick a custom font
 * by family name, not by weight, so there is one family per weight and `appFontStyle` maps a
 * weight to its family. The notepad keeps its own handwriting font (`noteFont.ts`).
 */
export const APP_FONT = {
  regular: 'Poppins',
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
} as const;

let loading: Promise<void> | null = null;

/**
 * Loads the fonts once. Safe to call often. `expo-font` is imported here, not at the top, so a
 * build whose native side lacks it keeps the system font instead of failing.
 */
export function loadAppFonts(): Promise<void> {
  loading ??= import('expo-font')
    .then((Font) =>
      Font.loadAsync({
        [APP_FONT.regular]: require('../../assets/fonts/Poppins-Regular.ttf') as number,
        [APP_FONT.medium]: require('../../assets/fonts/Poppins-Medium.ttf') as number,
        [APP_FONT.semibold]: require('../../assets/fonts/Poppins-SemiBold.ttf') as number,
        [APP_FONT.bold]: require('../../assets/fonts/Poppins-Bold.ttf') as number,
      }),
    )
    .catch(() => {
      loading = null;
    });
  return loading;
}

function familyFor(weight: TextStyle['fontWeight']): string {
  const w = weight === 'bold' ? 700 : Number(weight ?? 400);
  if (w >= 700) return APP_FONT.bold;
  if (w >= 600) return APP_FONT.semibold;
  if (w >= 500) return APP_FONT.medium;
  return APP_FONT.regular;
}

/**
 * The style with Poppins applied for its weight (`fontWeight` removed so the platform does not
 * synthesise bold on top). A style that already names a family (the notepad's Kalam, a monospace
 * figure) is left alone.
 */
export function appFontStyle(style?: StyleProp<TextStyle>): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return flat;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: familyFor(fontWeight) };
}
