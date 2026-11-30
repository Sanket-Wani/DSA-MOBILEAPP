import { Pencil } from 'lucide-react-native';
import { createElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import type { FileRecord } from '@/api/files';
import { Card, Text } from '@/design/components';
import type { BadgeVariant } from '@/design/components/Badge';
import { theme } from '@/design/theme';

import { displayFileId, productCode } from '../formState';
import type { LoginTab } from '../journey';
import type { NoteData } from '../notepad';
import { palette } from '../palette';
import { SIZE } from '../layout';
import { productIcon } from '../productIcon';
import { stageLabel, stageVariant } from '../tabs';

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
        <View style={styles.head}>
          <Text
            style={[styles.company, styles.flex]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {f.company_name}
          </Text>
          {f.status ? (
            <View style={[styles.pill, { backgroundColor: PILL_BG[stageVariant(f.status)] }]}>
              <View style={styles.pillDot} />
              <Text style={styles.pillText} numberOfLines={1}>
                {stageLabel(f.status)}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.summary}>
          <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no">
            {createElement(productIcon(f), { size: 20, color: '#444444' })}
            <Text style={styles.tileText}>{productCode(f)}</Text>
          </View>
          <View style={[styles.main, expanded && styles.mainOpen]}>
            <Text style={styles.detail} numberOfLines={1}>
              Client rep: {f.client_name}
            </Text>
            <View style={styles.sideRow}>
              <Text style={[styles.detail, styles.flex]} numberOfLines={1}>
                GSTN: {f.gst_no || 'Unregistered'}
              </Text>
              {f.source && !expanded ? (
                <Text style={styles.detail} numberOfLines={1}>
                  Source: {f.source}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.editPos}>
          <EditButton id={id} editing={editing} onPress={onEdit} />
        </View>
      ) : null}

      {expanded ? (
        <View style={styles.body}>
          {editing && form ? (
            <View style={styles.editHead}>
              <View style={styles.editingTag}>
                <Text style={styles.editingText}>Editing</Text>
              </View>
            </View>
          ) : (
            <View style={styles.parties}>
              <View style={styles.party}>
                <Text style={styles.partyName} numberOfLines={1}>
                  {f.firm_name || 'Mavin Credits'}
                </Text>
                {f.sales_member_name ? (
                  <Text style={styles.partyRep} numberOfLines={1}>
                    Our rep: {f.sales_member_name}
                  </Text>
                ) : null}
              </View>
              <View style={styles.party}>
                <Text style={styles.partyName} numberOfLines={1}>
                  {f.bank_name}
                </Text>
                {f.bank_manager_name ? (
                  <Text style={styles.partyRep} numberOfLines={1}>
                    Bank rep: {f.bank_manager_name}
                  </Text>
                ) : null}
              </View>
            </View>
          )}

          {editing && form ? form : null}

          {/* Its own raised white section, as in the reference. */}
          <View style={styles.journeyCard}>
            <JourneyTracker
              note={noteData}
              open={openNote}
              onStage={onStage}
              onDisbursement={onDisbursement}
            />
          </View>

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

/** Status pill fills: amber for Login, blue for Sanction, green for Disbursement. */
const PILL_BG: Record<BadgeVariant, string> = {
  warning: '#fbe075',
  info: '#cfe2f7',
  success: '#cdeed8',
  danger: '#f8cfd1',
  neutral: '#e5e7eb',
};

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: SIZE.pad,
    paddingVertical: 16,
    gap: SIZE.gap,
    borderRadius: 12,
    borderWidth: 0,
    marginBottom: 5,
  },
  top: { gap: 5 },
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  company: {
    fontSize: 16,
    fontWeight: theme.fontWeight.semibold,
    color: '#000000',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#000000' },
  pillText: { fontSize: 12, color: '#000000' },
  summary: { flexDirection: 'row', gap: 9, alignItems: 'flex-end' },
  tile: {
    width: 62,
    height: 48,
    flexDirection: 'row',
    borderRadius: 8,
    backgroundColor: '#d9d9d9',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  tileText: { fontSize: 14, color: '#000000' },
  main: { flex: 1, minWidth: 0, gap: 0 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  flex: { flex: 1 },
  // Client rep, GSTN and Source share one size.
  detail: { fontSize: 9.6, lineHeight: 14, color: '#6b7280' },
  body: {
    gap: SIZE.gap,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: SIZE.gap,
  },
  mainOpen: { marginRight: 44 },
  // The pencil sits at the right of the product row, level with the tile.
  editPos: { position: 'absolute', right: SIZE.pad, top: 16 + 22 + 5 + 9 },
  journeyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 14,
    marginTop: 4,
    marginBottom: 4,
    // The diagram sits in the middle of the section.
    alignItems: 'center',
    // Spread evenly on every side (no offset); a plain elevation would fall only below.
    boxShadow: '0 0 12px rgba(0, 0, 0, 0.16)',
  },
  parties: { flexDirection: 'row', gap: theme.space[3] },
  party: { flex: 1, minWidth: 0, gap: 0 },
  partyName: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: theme.fontWeight.semibold,
    color: '#000000',
  },
  partyRep: { fontSize: 12, lineHeight: 16, color: '#6b7280' },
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
