import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { theme } from '../theme';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
  /** Smaller button for dense screens (36 high; hit slop keeps the touch area). */
  compact?: boolean;
};

const { colors } = theme;

const palette: Record<
  ButtonVariant,
  { bg: string; pressed: string; border: string; text: string }
> = {
  primary: {
    bg: colors.actionPrimary,
    pressed: colors.actionPrimaryHover,
    border: colors.actionPrimary,
    text: colors.textInverse,
  },
  secondary: {
    bg: colors.actionSecondary,
    pressed: colors.actionSecondaryHover,
    border: colors.borderStrong,
    text: colors.textPrimary,
  },
  tertiary: {
    bg: 'transparent',
    pressed: colors.surfaceHover,
    border: 'transparent',
    text: colors.textPrimary,
  },
  destructive: {
    bg: colors.danger,
    pressed: colors.danger,
    border: colors.danger,
    text: colors.textInverse,
  },
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  compact = false,
  disabled,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const inactive = Boolean(disabled) || loading;
  const p = palette[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: pressed ? p.pressed : p.bg, borderColor: p.border },
        compact && styles.compact,
        inactive && styles.inactive,
      ]}
      hitSlop={compact ? 6 : undefined}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={p.text} />
      ) : (
        <Text
          variant="label"
          style={{ color: p.text, fontSize: compact ? theme.fontSize.md : theme.fontSize.lg }}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: theme.touchTarget,
    paddingHorizontal: theme.space[4],
    borderRadius: theme.radius.md,
    borderWidth: theme.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 36, paddingHorizontal: theme.space[3] },
  inactive: { opacity: 0.5 },
});
