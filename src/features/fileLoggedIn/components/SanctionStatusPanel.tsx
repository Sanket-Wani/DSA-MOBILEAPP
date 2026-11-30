import { Eye, Trash2, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View, type TextInputProps } from 'react-native';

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
import { DROP, RULE_HEIGHT, palette } from '../palette';

import { NoteInput, NoteText } from './NoteText';
import { LinkButton, RemoveButton, useRuleLines } from './panelParts';

export type SanctionStatusPanelProps = { note: NoteData; onChange: (next: NoteData) => void };

/** The margin lines are at x = 34 and 38, so the radios live in the 32px to their left. */
const RADIO_COL = 32;
const LABEL_COL = 118;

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

  const deleteLetter = (id: string) => {
    const files = { ...status.files };
    delete files[id];
    setStatus({ ...status, files });
  };

  const setItems = (items: typeof inPrinciple.items) =>
    onChange(withQueries(note, 'Sanction', { ...inPrinciple, items }));

  /** The Letter button, or View / Delete icons once a letter is on file. */
  const letterControls = (id: string) => (
    <View style={styles.letter}>
      {status.files[id] ? (
        // A letter is on file: just View and Delete, as icons.
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View letter"
            accessibilityHint={status.files[id]}
            onPress={() => Alert.alert('Letter', status.files[id])}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Eye size={14} color={palette.link} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete letter"
            onPress={() =>
              Alert.alert('Delete letter', `Remove ${status.files[id]}?`, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => deleteLetter(id) },
              ])
            }
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Trash2 size={14} color={palette.danger} />
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload letter"
          onPress={() => upload(id)}
          hitSlop={8}
          style={styles.uploadBtn}
        >
          <Upload size={13} color={palette.link} />
          <NoteText style={styles.uploadText}>Letter</NoteText>
        </Pressable>
      )}
    </View>
  );

  /**
   * In-Principle's entry, all in the Particulars column: "+ Add query" on the status's own line
   * while there are no queries; each added query takes a line and the button moves to the line
   * below the last one, pushing the statuses under it down.
   */
  const inPrincipleEntry = (selected: boolean) => (
    <View style={styles.flex}>
      {inPrinciple.items.map((q, i) => (
        <PartQuery
          key={i}
          n={i + 1}
          text={q.text}
          onRemove={() => setItems(inPrinciple.items.filter((_, k) => k !== i))}
        />
      ))}
      <View style={styles.line}>
        {!selected ? null : adding ? (
          <>
            <NoteText style={styles.queryNo}>{inPrinciple.items.length + 1}.</NoteText>
            <GrowInput
              accessibilityLabel="New query"
              autoFocus
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={finishQuery}
              onBlur={finishQuery}
              placeholder="Type a query"
            />
          </>
        ) : (
          <LinkButton compact title="+ Add query" onPress={() => setAdding(true)} />
        )}
        {/* The Letter button is on this same line, at the right. */}
        {selected || status.files['in-principle'] ? letterControls('in-principle') : null}
      </View>
    </View>
  );

  return (
    <View accessibilityLabel="Sanction status">
      <View style={[styles.row, styles.rowFixed, styles.head]}>
        <View style={styles.radioCol} />
        <NoteText style={[styles.headText, styles.labelCol]}>Status</NoteText>
        <NoteText style={[styles.headText, styles.flex]}>Particulars</NoteText>
      </View>

      {SANCTION_STATUSES.map((s) => {
        const selected = status.selected === s.id;
        // These rows are as many ruled lines tall as their queries or typed text need.
        return (
          <View key={s.id} style={[styles.row, styles.rowGrow]}>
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

            {s.id === 'in-principle' ? (
              inPrincipleEntry(selected)
            ) : (
              // Reason rows grow with the text, so the box fills the row.

              <View style={[styles.flex, styles.particulars]}>
                {/* An entry exists only for the chosen status: no radio, no input. */}
                {s.id === 'final' && selected ? (
                  <GrowInput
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
                    style={note.disb.locked ? styles.locked : undefined}
                  />
                ) : null}

                {s.upload ? (
                  // The Letter button appears once this status is chosen; a letter already on file
                  // keeps its View / Delete icons even after the status is unchosen.
                  selected || status.files[s.id] ? (
                    letterControls(s.id)
                  ) : null
                ) : selected ? (
                  <GrowInput
                    accessibilityLabel={`${s.label} reason`}
                    value={status.reasons[s.id] ?? ''}
                    onChangeText={(t) =>
                      setStatus({ ...status, reasons: { ...status.reasons, [s.id]: t } })
                    }
                    placeholder="Reason"
                  />
                ) : null}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/**
 * A text entry that grows downward with what is typed, a whole number of ruled lines at a time:
 * each line of text sits on one rule, and the row around it grows with it.
 */
function GrowInput(props: TextInputProps) {
  const [lines, setLines] = useState(1);
  return (
    <NoteInput
      multiline
      scrollEnabled={false}
      submitBehavior="submit"
      returnKeyType="done"
      onContentSizeChange={(e) =>
        setLines(Math.max(1, Math.round(e.nativeEvent.contentSize.height / RULE_HEIGHT)))
      }
      {...props}
      style={[styles.growInput, props.style, { height: RULE_HEIGHT * lines }]}
    />
  );
}

/** One In-Principle query in the Particulars column: number and text on the rules, and a remove. */
function PartQuery({ n, text, onRemove }: { n: number; text: string; onRemove: () => void }) {
  const { rows, onTextLayout } = useRuleLines();
  return (
    <View style={[styles.line, { height: RULE_HEIGHT * rows }]}>
      <NoteText style={styles.partText} onTextLayout={onTextLayout}>
        <NoteText style={styles.queryNo}>{n}.</NoteText> {text}
      </NoteText>
      <RemoveButton label={`Remove query ${n}`} onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  // One ruled line per status: radio, name and entry all on that line (the paper draws the line).
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    // Full width, like every RuleRow.
    // The table runs from just right of the margin lines to nearly the paper's right edge.
    marginLeft: -48,
    marginRight: -12,
    paddingLeft: 44,
    paddingRight: 6,
  },
  head: {},
  // The header and one-line rows are exactly one ruled line tall.
  rowFixed: { height: RULE_HEIGHT },
  // Every status row is as many ruled lines tall as its text or queries need.
  rowGrow: { minHeight: RULE_HEIGHT, alignItems: 'flex-start' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, height: RULE_HEIGHT },
  partText: { flex: 1, fontSize: 12, lineHeight: RULE_HEIGHT, ...DROP },
  headText: { fontSize: 13, lineHeight: RULE_HEIGHT, fontWeight: '700', ...DROP },
  // Non-text items drop a little less than text so they stand on the same line.
  // The radios sit in the left margin, left of the two vertical blue lines, on their row's line.
  radioCol: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: RADIO_COL,
    height: RULE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: 3 }],
  },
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
  labelCol: { width: LABEL_COL, fontSize: 11.5, lineHeight: RULE_HEIGHT, ...DROP },
  flex: { flex: 1 },
  queryNo: { fontSize: 12, lineHeight: RULE_HEIGHT, fontWeight: '700', ...DROP },
  particulars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    transform: [{ translateY: 3 }],
  },
  // The entry's underline lies on the ruled line.
  input: {
    flex: 1,
    height: 22,
    paddingVertical: 0,
    paddingHorizontal: 4,
    fontSize: 12.15,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
  },
  // Each line of text is one ruled line tall; the underline lies on the last rule.
  growInput: {
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: 4,
    fontSize: 12.15,
    lineHeight: RULE_HEIGHT,
    textAlignVertical: 'center',
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
  },
  locked: { opacity: 0.5 },
  // Pushed to the right edge of the row.
  letter: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  // Icon-only View / Delete buttons, the size of the Letter button.
  iconBtn: {
    width: 26,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.8,
    borderColor: palette.link,
    borderRadius: 6,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 22,
    paddingHorizontal: 6,
    borderWidth: 0.8,
    borderColor: palette.link,
    borderRadius: 6,
  },
  uploadText: { fontSize: 11, lineHeight: 14 },
});
