import { Check, ChevronDown } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DropdownMenu, Text } from '@/design/components';
import { theme } from '@/design/theme';

import { SIZE } from './size';
import { fieldPalette as palette } from './palette';

import { FloatField, fieldStyles } from './FloatField';

const OPTION_HEIGHT = 40;

export type Option = { value: string; label: string };

export type SelectFieldProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  /** `float`: notched label on the border (form). `filter`: "Label:" text before the box (toolbar). */
  variant?: 'float' | 'filter';
  /** Less side padding, for narrow cells (invoice table columns). */
  dense?: boolean;
};

/**
 * Dropdown: a field that opens a menu directly under it. Used for Product, Firm, Sales member,
 * Bank and the two list filters.
 */
export function SelectField({
  label,
  value,
  options,
  onChange,
  variant = 'float',
  dense,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const current = options.find((o) => o.value === value);

  const button = (
    <Pressable
      ref={anchor}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: current?.label ?? '' }}
      onPress={() => setOpen(true)}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[
        variant === 'float' ? fieldStyles.box : styles.filterBox,
        styles.row,
        dense && fieldStyles.dense,
        open && styles.rowOpen,
      ]}
    >
      <Text numberOfLines={1} style={styles.value}>
        {current?.label ?? ''}
      </Text>
      <ChevronDown
        size={SIZE.icon}
        color={open ? palette.formBar : theme.colors.textSecondary}
        style={open ? styles.chevronOpen : undefined}
      />
    </Pressable>
  );

  return (
    <>
      {variant === 'float' ? (
        <FloatField label={label}>{button}</FloatField>
      ) : (
        <View style={styles.filter}>
          <Text style={styles.filterLabel}>{label}:</Text>
          <View style={styles.filterButton}>{button}</View>
        </View>
      )}
      <DropdownMenu visible={open} anchorRef={anchor} onClose={() => setOpen(false)}>
        {options.length === 0 ? (
          <Text style={styles.empty}>
            No {label.toLowerCase()} options are set up yet. Add them in the web app, then reopen
            this list.
          </Text>
        ) : (
          <ScrollView
            ref={list}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            // Open with the chosen option in view, not always at the top of a long list.
            onLayout={() => {
              const at = options.findIndex((o) => o.value === value);
              if (at > 2) list.current?.scrollTo({ y: (at - 2) * OPTION_HEIGHT, animated: false });
            }}
          >
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  accessibilityRole="radio"
                  accessibilityLabel={o.label}
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionOn,
                    pressed && styles.optionPressed,
                  ]}
                >
                  <Text style={[styles.optionText, selected && styles.optionTextOn]}>
                    {o.label}
                  </Text>
                  {selected ? <Check size={SIZE.icon} color={palette.editBlue} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </DropdownMenu>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  value: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterLabel: { fontSize: SIZE.textSmall, fontWeight: '500', color: theme.colors.textSecondary },
  filterButton: { flex: 1 },
  filterBox: {
    minHeight: SIZE.control,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
  },
  rowOpen: { borderColor: palette.formBar },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  option: {
    minHeight: OPTION_HEIGHT,
    paddingHorizontal: 10,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionOn: { backgroundColor: '#eff6ff' },
  optionPressed: { backgroundColor: theme.colors.surfaceMuted },
  optionText: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  optionTextOn: { fontWeight: '600', color: palette.editingText },
  empty: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, padding: 12 },
});
