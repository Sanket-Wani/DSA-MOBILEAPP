import { FolderOpen, Pencil } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import type { FileRecord } from '@/api/files';
import { Badge, Card, Text } from '@/design/components';
import { theme } from '@/design/theme';
import { formatDate } from '@/lib/format';

import { displayFileId, productCode } from '../formState';
import type { LoginTab } from '../journey';
import type { NoteData } from '../notepad';
import { palette } from '../palette';
import { SIZE } from '../layout';
import { fileStatusVariant } from '../tabs';

import { JourneyTracker } from './JourneyTracker';

export type NoteKind = 'login' | 'disb';

export type FileCardProps = {
  file: FileRecord;
  /** The record's details are open under its summary. */
  expanded: boolean;
  onToggle: () => void;
  /** This card's record is open in the edit form. */
  editing: boolean;
  /** This file's session note data: it drives the journey tracker. */
  noteData: NoteData;
  /** Which note is open under this card, if any. */
  openNote: NoteKind | null;
  onEdit: () => void;
  /** A journey tab was tapped: open (or close) that section's note. */
  onStage: (stage: LoginTab | 'Sanction') => void;
  onDisbursement: () => void;
  /** The open note, rendered under the journey. */
  note?: ReactNode;
  /** The edit form, rendered in place of the details. */
  form?: ReactNode;
  /** Extra props for the card's root view (e.g. touch markers). */
  viewProps?: ViewProps;
};

/**
 * One lead. Closed it is only the summary of the reference mock-up: product tile, company, status
 * pill, firm, bank and source. Tapping it opens the details under it: file, client and reps, the
 * Edit icon, the journey and its notes (or the edit form).
 */
export function FileCard({
  file: f,
  expanded,
  onToggle,
  editing,
  noteData,
  openNote,
  onEdit,
  onStage,
  onDisbursement,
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
        accessibilityLabel={`${expanded ? 'Hide' : 'Show'} details of ${f.company_name}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.top}
      >
        <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no">
          <FolderOpen size={22} color={theme.colors.textSecondary} />
          <Text style={styles.tileText}>{productCode(f)}</Text>
        </View>

        <View style={styles.main}>
          <View style={styles.sideRow}>
            <Text style={[styles.company, styles.flex]} numberOfLines={2}>
              {f.company_name}
            </Text>
            {f.status ? <Badge dot label={f.status} variant={fileStatusVariant(f.status)} /> : null}
          </View>
          <Text style={styles.secondary} numberOfLines={1}>
            Firm: {f.firm_name || 'Mavin Credits'}
          </Text>
          <View style={styles.sideRow}>
            <Text style={[styles.secondary, styles.flex]} numberOfLines={1}>
              {f.bank_name}
            </Text>
            {f.source ? <Text style={styles.secondary}>Source: {f.source}</Text> : null}
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          {editing && form ? (
            <View style={styles.editHead}>
              <View style={styles.editingTag}>
                <Text style={styles.editingText}>Editing</Text>
              </View>
              <EditButton id={id} editing={editing} onPress={onEdit} />
            </View>
          ) : (
            <View style={styles.detailsRow}>
              <View style={styles.details}>
                <View style={styles.line}>
                  <Text style={styles.meta}>{f.product_name}</Text>
                  <Text style={styles.meta}>{formatDate(f.login_date)}</Text>
                  <Text style={styles.id}>{id}</Text>
                </View>
                <View style={styles.line}>
                  <Text style={styles.meta}>Client: {f.client_name}</Text>
                  <Text style={styles.meta}>GSTN: {f.gst_no || 'Unregistered'}</Text>
                  {f.sales_member_name ? (
                    <Text style={styles.meta}>{f.sales_member_name}</Text>
                  ) : null}
                </View>
                {f.code || f.bank_manager_name ? (
                  <View style={styles.line}>
                    {f.code ? <Text style={styles.meta}>Code: {f.code}</Text> : null}
                    {f.bank_manager_name ? (
                      <Text style={styles.meta}>{f.bank_manager_name}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
              <EditButton id={id} editing={editing} onPress={onEdit} />
            </View>
          )}

          {editing && form ? form : null}

          <JourneyTracker
            note={noteData}
            open={openNote}
            onStage={onStage}
            onDisbursement={onDisbursement}
          />

          {openNote ? note : null}
        </View>
      ) : null}
    </Card>
  );
}

/** Small icon-only Edit button. */
function EditButton({
  id,
  editing,
  onPress,
}: {
  id: string;
  editing: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit file ${id}`}
      accessibilityState={{ expanded: editing }}
      onPress={onPress}
      hitSlop={10}
      style={[styles.edit, editing && styles.editOn]}
    >
      <Pencil size={13} color={theme.colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: SIZE.gap, padding: SIZE.pad },
  top: { flexDirection: 'row', gap: theme.space[3], alignItems: 'center' },
  tile: {
    width: 76,
    flexDirection: 'row',
    height: 64,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  main: { flex: 1, minWidth: 0, gap: 2 },
  company: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  flex: { flex: 1 },
  secondary: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  body: {
    gap: SIZE.gap,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: SIZE.gap,
  },
  detailsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space[2] },
  details: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space[3], rowGap: 2 },
  meta: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  id: { fontSize: SIZE.textSmall, fontWeight: '600', color: theme.colors.actionPrimary },
  edit: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 7,
    backgroundColor: '#ffffff',
  },
  editOn: { backgroundColor: palette.editingBg, borderColor: palette.editBlue },
  editHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
});
