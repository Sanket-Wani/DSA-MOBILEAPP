import { Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDate } from '@/lib/format';

import {
  checkEntry,
  disbChart,
  disbRemaining,
  disbTotal,
  formatTyped,
  money,
  parseDateInput,
  parseEntryAmount,
  removeEntry,
  sanctionOf,
  saveEntry,
  todayIso,
  type NoteData,
} from '../notepad';
import { DROP, RULE_HEIGHT, palette } from '../palette';

import { DisbPie } from './DisbPie';
import { NoteHeading, NoteShell } from './NoteShell';
import { NoteInput, NoteText } from './NoteText';

export type DisbursementNoteProps = {
  note: NoteData;
  onChange: (next: NoteData) => void;
  onClose?: () => void;
};

const ROW = RULE_HEIGHT;
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The Disbursement note as on the live web: a summary box (total sanctioned, disbursed, pending),
 * the hatched chart, and the Date / Amount records with a Total row. The web's Invoice column is
 * left out on purpose (owner, 2026-11-29). An entry is saved on Enter or when you leave its row;
 * the first one locks the final sanction amount. Like the web, the data lives in session memory.
 */
export function DisbursementNote({ note, onChange, onClose }: DisbursementNoteProps) {
  const sanction = sanctionOf(note);
  const entries = note.disb.entries;
  const total = disbTotal(note);
  const remaining = disbRemaining(note);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  // A warning shows for 2.2 s (a repeated one restarts the timer).
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 2200);
    return () => clearTimeout(timer);
  }, [error]);

  const start = (id: string) => {
    const existing = entries.find((e) => e.id === id);
    setDate(formatDate(existing?.date ?? todayIso()));
    setAmount(existing ? formatTyped(String(existing.amount)) : '');
    setEditingId(id);
    setError('');
  };
  const finish = () => {
    setEditingId(null);
    setError('');
  };

  /** Saves the row if it is valid. Returns whether it was saved. */
  const commit = (): boolean => {
    if (!editingId) return false;
    const previous = entries.find((e) => e.id === editingId)?.date ?? todayIso();
    const iso = parseDateInput(date) ?? previous;
    const result = checkEntry(note, editingId, iso, amount);
    if (result.kind === 'error') setError(result.message);
    if (result.kind !== 'ok') return false;
    onChange(saveEntry(note, editingId, iso, result.amount).note);
    return true;
  };

  // Leaving the row (focus moves to neither of its two inputs) saves it and closes it.
  const focused = useRef(false);
  const onFocus = () => {
    focused.current = true;
  };
  const onBlur = () => {
    focused.current = false;
    setTimeout(() => {
      if (focused.current) return;
      commit();
      finish();
    }, 80);
  };
  const onSubmit = () => {
    if (commit()) finish();
  };

  /** Indian digit grouping while typing; a keystroke that goes past what is left is refused. */
  const onAmount = (text: string) => {
    const formatted = formatTyped(text);
    const previous = entries.find((e) => e.id === editingId)?.amount ?? 0;
    const available = round2(remaining + previous);
    if (parseEntryAmount(formatted) > available) {
      setError(`Only ${money(available)} is left`);
      return;
    }
    setAmount(formatted);
  };

  const canAdd = sanction != null && remaining > 0;
  const rows = entries.length + 3;
  const chart = disbChart(note);
  const dash = (v: number | null) => (v != null ? money(v) : '—');
  const sumRows = [
    { label: 'Total Sanctioned -', value: dash(sanction) },
    { label: 'Total Disbursed -', value: money(total) },
    { label: 'Pending -', value: dash(sanction != null ? remaining : null) },
  ];

  const dateInput = (
    <NoteInput
      accessibilityLabel="Date"
      value={date}
      onChangeText={setDate}
      onFocus={onFocus}
      onBlur={onBlur}
      onSubmitEditing={onSubmit}
      placeholder="dd/mm/yyyy"
      style={styles.input}
    />
  );
  const amountInput = (withDelete: boolean) => (
    <View style={styles.editCell}>
      <NoteInput
        accessibilityLabel="Amount"
        autoFocus
        value={amount}
        onChangeText={onAmount}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmit}
        keyboardType="decimal-pad"
        placeholder="Amount"
        style={[styles.input, styles.flex]}
      />
      {withDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete entry"
          hitSlop={12}
          onPress={() => {
            onChange(removeEntry(note, editingId!));
            finish();
          }}
        >
          <Trash2 size={13} color={palette.danger} />
        </Pressable>
      ) : null}
    </View>
  );

  const body = Array.from({ length: rows }, (_, i) => {
    const entry = entries[i];
    const last = i === rows - 1;
    if (entry) {
      const open = editingId === entry.id;
      return (
        <Row key={entry.id}>
          <Cell>
            {open ? dateInput : <NoteText style={styles.cell}>{formatDate(entry.date)}</NoteText>}
          </Cell>
          <Cell>
            {open ? (
              amountInput(true)
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit entry ${formatDate(entry.date)} ${money(entry.amount)}`}
                disabled={editingId !== null}
                onPress={() => start(entry.id)}
                hitSlop={6}
              >
                <NoteText style={styles.cell}>{money(entry.amount)}</NoteText>
              </Pressable>
            )}
          </Cell>
        </Row>
      );
    }
    if (i === entries.length && (canAdd || editingId === 'new')) {
      const adding = editingId === 'new';
      return (
        <Row key="add">
          <Cell>
            {error ? (
              <NoteText accessibilityRole="alert" style={[styles.cell, styles.error]}>
                {error}
              </NoteText>
            ) : adding ? (
              dateInput
            ) : null}
          </Cell>
          <Cell>
            {adding ? (
              amountInput(false)
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add Amount"
                disabled={editingId !== null}
                onPress={() => start('new')}
                hitSlop={6}
              >
                <NoteText style={[styles.cell, styles.link]}>Add Amount</NoteText>
              </Pressable>
            )}
          </Cell>
        </Row>
      );
    }
    if (last) {
      return (
        <Row key="total" last>
          <Cell total>
            <NoteText style={[styles.cell, styles.bold]}>Total</NoteText>
          </Cell>
          <Cell total>
            <NoteText style={[styles.cell, styles.bold]}>{money(total)}</NoteText>
          </Cell>
        </Row>
      );
    }
    // An empty row still has its two cells, so it keeps the grid's lines like every other row.
    return (
      <Row key={`empty${i}`}>
        <Cell />
        <Cell />
      </Row>
    );
  });

  return (
    <NoteShell label="Disbursement note" onClose={onClose}>
      <NoteHeading>Disbursement</NoteHeading>

      <View style={styles.top}>
        <View accessibilityLabel="Disbursement Summary" style={styles.summary}>
          <NoteText style={[styles.sumTitle, styles.bold]} numberOfLines={1}>
            Disbursement Summary
          </NoteText>
          {/* Two columns, so every amount starts at the same place whatever its label's length. */}
          <View style={styles.sumBody}>
            <View style={styles.sumCol}>
              {sumRows.map((r) => (
                <NoteText key={r.label} style={styles.sumLabel} numberOfLines={1}>
                  {r.label}
                </NoteText>
              ))}
            </View>
            <View style={styles.sumCol}>
              {sumRows.map((r) => (
                <NoteText key={r.label} style={[styles.sumValue, styles.bold]} numberOfLines={1}>
                  {r.value}
                </NoteText>
              ))}
            </View>
          </View>
        </View>
        <DisbPie chart={chart} />
      </View>

      <View accessibilityLabel="Disbursement records" style={styles.table}>
        <Row head>
          <Cell>
            <NoteText style={[styles.head, styles.bold]}>Date</NoteText>
          </Cell>
          <Cell>
            <NoteText style={[styles.head, styles.bold]}>Amount</NoteText>
          </Cell>
        </Row>
        {body}
      </View>
    </NoteShell>
  );
}

function Row({ children }: { children?: ReactNode; head?: boolean; last?: boolean }) {
  return <View style={styles.row}>{children}</View>;
}

/** Cells are separated by a navy vertical line, as in the web's grid. */
function Cell({ children, total }: { children?: ReactNode; total?: boolean }) {
  return <View style={[styles.cellBox, total && styles.cellTotal]}>{children}</View>;
}

/** Lighter than the ink: the grid should frame the figures, not shout over them. */
const GRID = 'rgba(30, 58, 138, 0.4)';
const LINE = { borderColor: GRID };

const styles = StyleSheet.create({
  top: {
    // Summary box at the left, chart at the right, side by side; the table comes below.
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    // One blank ruled line under the heading, then the box: four lines tall (title + 3 rows).
    paddingTop: ROW,
    minHeight: ROW * 5,
  },
  summary: {
    ...LINE,
    borderWidth: 1,
    paddingHorizontal: 4,
    // The box is only as wide as its content (its right edge sits just past the longest row),
    // and the chart takes the room that frees up on the right. Nothing may spill out of it: under
    // pressure only the labels give way, never the figures.
    flexShrink: 1,
    minWidth: 0,
    overflow: 'hidden',
    height: ROW * 4,
  },
  // The same sizes as the Sanction note: 13 bold for headings, 11.5 for the rest.
  sumTitle: { fontSize: 13, lineHeight: ROW, ...DROP },
  sumBody: { flexDirection: 'row', gap: 6 },
  sumCol: { flexShrink: 1 },
  // The Sanction note's size (11.5), on one line: wide enough for "Total Sanctioned -".
  sumLabel: {
    minWidth: 84,
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: ROW,
    paddingLeft: 4,
    ...DROP,
  },
  sumValue: { height: ROW, fontSize: 11.5, lineHeight: ROW, ...DROP },
  // One blank ruled line above the table; every row is exactly one ruled line tall.
  // Top and left edges here; every cell draws its own right and bottom edge, so all four sides of
  // every cell (empty ones too) have the same line.
  table: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderTopColor: GRID,
    borderLeftColor: GRID,
    marginTop: ROW,
  },
  row: { flexDirection: 'row', height: ROW },
  // A heavier line above the Total row: its cells add a second pixel on top.
  cellTotal: { borderTopWidth: 1, borderTopColor: GRID },
  cellBox: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderRightColor: GRID,
    borderBottomColor: GRID,
  },
  head: { fontSize: 14.4, ...DROP },
  cell: { fontSize: 12.15, lineHeight: 20, ...DROP },
  bold: { fontWeight: '700' },
  link: { fontWeight: '700' },
  flex: { flex: 1 },
  editCell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: {
    height: 22,
    paddingVertical: 0,
    paddingHorizontal: 4,
    fontSize: 12.15,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
  },
  error: { color: palette.danger },
});
