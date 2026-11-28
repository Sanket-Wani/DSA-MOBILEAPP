import { Pencil } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewProps } from 'react-native';

import type { FileRecord } from '@/api/files';
import { Card, Text } from '@/design/components';
import { theme } from '@/design/theme';
import { formatDate } from '@/lib/format';

import { displayFileId } from '../formState';
import type { DisbStatus } from '../notepad';
import { palette } from '../palette';
import { COLUMN, SIZE } from '../layout';

export type NoteKind = 'login' | 'disb';

export type FileCardProps = {
  file: FileRecord;
  /** This card's record is open in the edit form. */
  editing: boolean;
  /** The Log in button colour: green when every title is complete. */
  loginComplete: boolean;
  /** Disbursement button: disabled, red while an amount is left, green when fully disbursed. */
  disbStatus: DisbStatus;
  /** Which note is open under this card, if any. */
  openNote: NoteKind | null;
  onEdit: () => void;
  onToggleNote: (kind: NoteKind) => void;
  /** The open note, rendered under the buttons. */
  note?: ReactNode;
  /** The edit form, rendered in place of the details. */
  form?: ReactNode;
  /** Extra props for the card's root view (e.g. touch markers). */
  viewProps?: ViewProps;
};

/** One record: Edit, File, Client, Firm, Bank blocks and the Log in / Disbursement buttons. */
export function FileCard({
  file: f,
  editing,
  loginComplete,
  disbStatus,
  openNote,
  onEdit,
  onToggleNote,
  note,
  form,
  viewProps,
}: FileCardProps) {
  const id = displayFileId(f.id);
  return (
    <Card
      accessibilityLabel={`File ${id}, ${f.company_name}, ${f.product_name}`}
      style={styles.card}
      {...viewProps}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit file ${id}`}
        onPress={onEdit}
        hitSlop={8}
        style={styles.edit}
      >
        <Pencil size={11} color={theme.colors.textPrimary} />
        <Text style={{ fontSize: SIZE.textSmall, fontWeight: '500' }}>Edit</Text>
      </Pressable>

      {editing && form ? (
        form
      ) : (
        // The web's table columns (File, Client, Firm, Bank) side by side; scroll sideways if they do not fit.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          contentContainerStyle={styles.columns}
        >
          <Block width={COLUMN.file}>
            <Text style={styles.primary}>{f.product_name}</Text>
            <Text style={styles.meta}>{formatDate(f.login_date)}</Text>
            <Text style={[styles.id, editing && styles.idEditing]}>{id}</Text>
          </Block>

          <Block width={COLUMN.client}>
            <Text style={styles.primary}>{f.company_name}</Text>
            <Text style={styles.secondary}>Client: {f.client_name}</Text>
            <Text style={styles.meta}>GSTN: {f.gst_no || 'Unregistered'}</Text>
          </Block>

          <Block width={COLUMN.firm}>
            <Text style={styles.primary}>
              {f.firm_name || 'Mavin Credits'}
              {f.code ? <Text style={styles.code}> ({f.code})</Text> : null}
            </Text>
            <Text style={styles.secondary}>{f.sales_member_name}</Text>
            {f.source ? <Text style={styles.meta}>Source: {f.source}</Text> : null}
          </Block>

          <Block width={COLUMN.bank}>
            <Text style={styles.primary}>{f.bank_name}</Text>
            {f.bank_manager_name ? (
              <Text style={styles.secondary}>{f.bank_manager_name}</Text>
            ) : null}
          </Block>
        </ScrollView>
      )}

      {editing ? (
        <View style={styles.editingTag}>
          <Text style={styles.editingText}>Editing</Text>
        </View>
      ) : null}

      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log in"
          accessibilityState={{ expanded: openNote === 'login' }}
          onPress={() => onToggleNote('login')}
          style={[
            styles.button,
            { backgroundColor: loginComplete ? palette.loginGreen : palette.loginRed },
          ]}
        >
          <Text style={styles.buttonText}>Log in</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Disbursement"
          accessibilityState={{
            disabled: disbStatus === 'disabled',
            expanded: openNote === 'disb',
          }}
          disabled={disbStatus === 'disabled'}
          onPress={() => onToggleNote('disb')}
          style={[styles.button, { backgroundColor: DISB_COLOR[disbStatus] }]}
        >
          <Text style={styles.buttonText}>Disbursement</Text>
        </Pressable>
      </View>

      {openNote ? note : null}
    </Card>
  );
}

function Block({ children, width }: { children: ReactNode; width: number }) {
  return <View style={[styles.block, { width }]}>{children}</View>;
}

/** Disbursement button colours by status. */
const DISB_COLOR = {
  disabled: palette.disabled,
  pending: palette.loginRed,
  done: palette.loginGreen,
} as const;

const styles = StyleSheet.create({
  columns: { gap: 20, paddingRight: 4 },
  card: { gap: SIZE.gap, padding: SIZE.pad },
  edit: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 28,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 6,
    backgroundColor: '#ffffff',
  },
  block: { gap: 1 },
  primary: { fontSize: SIZE.title, fontWeight: '600', color: theme.colors.textPrimary },
  secondary: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  meta: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  id: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.actionPrimary },
  idEditing: { color: palette.editBlue },
  code: { fontWeight: '500', color: theme.colors.textSecondary },
  editingTag: {
    alignSelf: 'flex-start',
    backgroundColor: palette.editingBg,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  editingText: {
    fontSize: 10,
    fontWeight: '700',
    color: palette.editingText,
    textTransform: 'uppercase',
  },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  button: {
    minHeight: SIZE.control,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#ffffff', fontSize: SIZE.text, fontWeight: '600' },
});
