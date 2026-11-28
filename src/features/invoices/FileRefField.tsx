import { ChevronDown } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import type { FileRecord } from '@/api/files';
import { FloatField, SIZE, fieldStyles, fieldPalette } from '@/design/compact';
import { DropdownMenu, Text } from '@/design/components';
import { theme } from '@/design/theme';

import { filterFiles } from './invoiceForm';

export type FileRefFieldProps = {
  /** Selected file id, or ''. */
  value: string;
  files: FileRecord[];
  loading: boolean;
  readOnly?: boolean;
  onSelect: (file: FileRecord) => void;
};

/**
 * "File Ref": pick an approved account. The web types into a combobox; here the field opens a menu
 * with a search box (id, company, client, product, bank) over the approved files.
 */
export function FileRefField({ value, files, loading, readOnly, onSelect }: FileRefFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const matches = filterFiles(files, query);

  return (
    <>
      <FloatField label="File Ref *">
        <Pressable
          ref={anchor}
          accessibilityRole="button"
          accessibilityLabel="File Ref"
          accessibilityValue={{ text: value }}
          disabled={readOnly}
          onPress={() => {
            setQuery('');
            setOpen(true);
          }}
          style={[fieldStyles.box, styles.row, readOnly && styles.readonly]}
        >
          <Text numberOfLines={1} style={[styles.value, !value && styles.placeholder]}>
            {value || 'Select approved account'}
          </Text>
          {readOnly ? null : <ChevronDown size={SIZE.icon} color={theme.colors.textSecondary} />}
        </Pressable>
      </FloatField>
      <DropdownMenu
        visible={open}
        anchorRef={anchor}
        onClose={() => setOpen(false)}
        maxHeight={320}
      >
        <TextInput
          accessibilityLabel="Search approved accounts"
          placeholder="Search file, company, client, product, bank"
          placeholderTextColor={theme.colors.textTertiary}
          value={query}
          onChangeText={setQuery}
          autoFocus
          style={styles.search}
        />
        <Text style={styles.count}>
          {loading
            ? 'Loading…'
            : `${files.length} approved account${files.length === 1 ? '' : 's'}`}
        </Text>
        <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {matches.length === 0 && !loading ? (
            <Text style={styles.empty}>No approved accounts match.</Text>
          ) : null}
          {matches.map((f) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              accessibilityLabel={`Select file ${f.id}`}
              onPress={() => {
                setOpen(false);
                onSelect(f);
              }}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <Text style={styles.optionId}>{f.id}</Text>
              <Text numberOfLines={1} style={styles.optionText}>
                {f.company_name} · {f.product_name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </DropdownMenu>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  readonly: { backgroundColor: fieldPalette.readonlyBg },
  value: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  placeholder: { color: theme.colors.textTertiary },
  search: {
    minHeight: SIZE.field,
    margin: 4,
    paddingHorizontal: 10,
    fontSize: SIZE.text,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: fieldPalette.fieldBorder,
    borderRadius: 8,
  },
  count: {
    fontSize: SIZE.label,
    color: theme.colors.textTertiary,
    paddingHorizontal: 10,
    paddingBottom: 4,
  },
  option: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7, gap: 1 },
  pressed: { backgroundColor: theme.colors.surfaceMuted },
  optionId: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  optionText: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  empty: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, padding: 12 },
});
