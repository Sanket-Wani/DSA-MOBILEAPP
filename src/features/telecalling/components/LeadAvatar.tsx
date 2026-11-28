import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { leadInitials } from '../filter';

export interface LeadAvatarProps {
  name: string;
  size: number;
  background: string;
  color: string;
  fontSize: number;
  fontWeight?: '700' | '800';
  borderColor?: string;
  /** Corner radius; defaults to a full circle. */
  radius?: number;
}

/** Avatar with up to two initials. Decorative: the name is always next to it. */
export function LeadAvatar({
  name,
  size,
  background,
  color,
  fontSize,
  fontWeight = '700',
  borderColor,
  radius = size / 2,
}: LeadAvatarProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: background,
        },
        borderColor ? { borderWidth: 2, borderColor } : null,
      ]}
    >
      <Text style={{ color, fontSize, fontWeight, lineHeight: fontSize + 4 }}>
        {leadInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
