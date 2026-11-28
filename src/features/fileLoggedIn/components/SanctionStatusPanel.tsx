import { Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { pickFileName } from '@/lib/upload';

import {
  EMPTY_QUERIES,
  SANCTION_STATUSES,
  formatTyped,
  withQueries,
  withinSanctionCap,
  type NoteData,
  type SanctionStatusData,
} from '../notepad';
import { palette } from '../palette';

import { NoteInput, NoteText } from './NoteText';
import { LinkButton } from './panelParts';

export type SanctionStatusPanelProps = { note: NoteData; onChange: (next: NoteData) => void };

const RADIO_COL = 28;
const LABEL_COL = 92;

/**
 * The Sanction "Status" section (live web): pick one status. In-Principle Sanction takes queries
 * and a letter, Final Sanction the final sanction amount (it is the Disbursement note's total,
 * locked once a disbursement is recorded) and a letter; the lost / on-hold statuses take a reason.
 * Letters are not uploaded: like the web, only the chosen file's name is kept.
 */
export function SanctionStatusPanel({ note, onChange }: SanctionStatusPanelProps) {
  const status = note.sanctionStatus;
  const setStatus = (next: SanctionStatusData) => onChange({ ...note, sanctionStatus: next });

  const inPrinciple = note.queries.Sanction ?? EMPTY_QUERIES;
  const final = note.queries.Final ?? EMPTY_QUERIES;

  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  /** Enter or leaving the box adds the typed query; an empty one adds nothing. */
  const finishQuery = () => {
    const text = query.trim();
    if (text) {
      onChange(
        withQueries(note, 'Sanction', {
          ...inPrinciple,
          items: [...inPrinciple.items, { text, done: false, docNeeded: true }],
        }),
      );
    }
    setQuery('');
    setAdding(false);
  };

  const upload = async (id: string) => {
    const name = await pickFileName();
    if (name) setStatus({ ...status, files: { ...status.files, [id]: name } });
  };

  return (
    <View accessibilityLabel="Sanction status">
      <View style={[styles.row, styles.head]}>
        <View style={styles.radioCol} />
        <NoteText style={[styles.headText, styles.labelCol]}>Status</NoteText>
        <NoteText style={[styles.headText, styles.flex]}>Particulars</NoteText>
      </View>

      {SANCTION_STATUSES.map((s) => {
        const selected = status.selected === s.id;
        return (
          <View key={s.id} style={styles.row}>
            <View style={styles.radioCol}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={s.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setStatus({ ...status, selected: s.id })}
                hitSlop={10}
                style={styles.radio}
              >
                {selected ? <View style={styles.radioDot} /> : null}
              </Pressable>
            </View>
            <NoteText style={styles.labelCol}>{s.label}</NoteText>

            <View style={[styles.flex, styles.particulars]}>
              {s.id === 'in-principle' ? (
                adding ? (
                  <NoteInput
                    accessibilityLabel="New query"
                    autoFocus
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={finishQuery}
                    onBlur={finishQuery}
                    placeholder="Type a query"
                    style={styles.input}
                  />
                ) : (
                  <LinkButton
                    title={`+ Add query${inPrinciple.items.length ? ` (${inPrinciple.items.length})` : ''}`}
                    onPress={() => setAdding(true)}
                  />
                )
              ) : null}

              {s.id === 'final' ? (
                <NoteInput
                  accessibilityLabel="Final sanction amount"
                  value={final.amount ?? ''}
                  editable={!note.disb.locked}
                  keyboardType="decimal-pad"
                  placeholder="Final sanction amount"
                  onChangeText={(t) => {
                    const formatted = formatTyped(t);
                    if (!withinSanctionCap(formatted)) return;
                    onChange(withQueries(note, 'Final', { ...final, amount: formatted }));
                  }}
                  style={[styles.input, note.disb.locked && styles.locked]}
                />
              ) : null}

              {s.upload ? (
                <View style={styles.letter}>
                  {status.files[s.id] ? (
                    <NoteText numberOfLines={1} style={styles.fileName}>
                      {status.files[s.id]}
                    </NoteText>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={status.files[s.id] ? 'Replace letter' : 'Upload letter'}
                    onPress={() => upload(s.id)}
                    hitSlop={8}
                    style={styles.uploadBtn}
                  >
                    <Upload size={13} color={palette.link} />
                    <NoteText style={styles.uploadText}>
                      {status.files[s.id] ? 'Replace letter' : 'Upload letter'}
                    </NoteText>
                  </Pressable>
                </View>
              ) : (
                <NoteInput
                  accessibilityLabel={`${s.label} reason`}
                  value={status.reasons[s.id] ?? ''}
                  onChangeText={(t) =>
                    setStatus({ ...status, reasons: { ...status.reasons, [s.id]: t } })
                  }
                  placeholder="Reason"
                  style={styles.input}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    minHeight: 44,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: palette.rule,
    // full-width ruled line, like every RuleRow
    marginLeft: -48,
    marginRight: -12,
    paddingLeft: 48,
    paddingRight: 12,
  },
  head: { minHeight: 34, alignItems: 'center', paddingVertical: 2 },
  headText: { fontSize: 13, fontWeight: '700' },
  radioCol: { width: RADIO_COL, alignItems: 'center', paddingTop: 2 },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.6,
    borderColor: palette.link,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.link },
  labelCol: { width: LABEL_COL, fontSize: 12.15 },
  flex: { flex: 1 },
  particulars: { gap: 6 },
  input: {
    minHeight: 30,
    paddingVertical: 0,
    paddingHorizontal: 4,
    fontSize: 12.15,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
  },
  locked: { opacity: 0.5 },
  letter: { gap: 4 },
  fileName: { fontSize: 11, opacity: 0.8 },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    minHeight: 30,
    paddingHorizontal: 8,
    borderWidth: 0.8,
    borderColor: palette.link,
    borderRadius: 6,
  },
  uploadText: { fontSize: 12 },
});
