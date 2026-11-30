import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { appFontStyle } from '../fonts';
import { theme, type TextVariant } from '../theme';

export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'inverse' | 'danger' | 'success';

const toneColor: Record<TextTone, string> = {
  primary: theme.colors.textPrimary,
  secondary: theme.colors.textSecondary,
  tertiary: theme.colors.textTertiary,
  inverse: theme.colors.textInverse,
  danger: theme.colors.danger,
  success: theme.colors.success,
};

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
};

export function Text({ variant = 'body', tone = 'primary', style, ...rest }: TextProps) {
  return (
    <RNText
      style={appFontStyle([theme.textVariants[variant], { color: toneColor[tone] }, style])}
      {...rest}
    />
  );
}
