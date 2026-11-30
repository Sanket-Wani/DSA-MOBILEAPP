import { Search, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { theme } from '../theme';

import { SIZE } from './size';
import { appFontStyle } from '@/design/fonts';

export type SearchBoxProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  /** Accessible name, e.g. "Search files". */
  label: string;
};

/** Search field with a magnifier and a Clear (x) button; the one search box of the compact screens. */
export function SearchBox({ value, onChangeText, placeholder, label }: SearchBoxProps) {
  return (
    <View style={styles.box}>
      <Search size={SIZE.icon} color={theme.colors.textTertiary} />
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        style={appFontStyle(styles.input)}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear"
          onPress={() => onChangeText('')}
          hitSlop={12}
        >
          <X size={SIZE.icon} color={theme.colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: SIZE.control + 2,
    paddingHorizontal: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 8,
  },
  input: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary, paddingVertical: 8 },
});
