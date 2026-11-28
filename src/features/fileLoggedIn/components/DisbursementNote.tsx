import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/design/components';
import { formatDate } from '@/lib/format';

import {
  checkEntry,
  disbRemaining,
  disbTotal,
  formatTyped,
  money,
  parseDateInput,
  removeEntry,
  sanctionOf,
  saveEntry,
  todayIso,
  type NoteData,
} from '../notepad';
import { palette } from '../palette';

import { NoteShell } from './NoteShell';
import { LinkButton, RuleRow } from './panelParts';

export type DisbursementNoteProps = { note: NoteData; onChange: (next: NoteData) => void };

/**
 * The Disbursement note: Total Sanction Amount and Remaining at the top, then Date / Amount
 * entries with "+ Add" and a Total row. Entries are saved as you type (the first one locks the
 * final sanction amount). Like the web, this data lives only in session memory.
 */
export function DisbursementNote({ note, onChange }: DisbursementNoteProps) {
  const sanction = sanctionOf(note);
  const remaining = disbRemaining(note);
  const entries = note.disb.entries;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  // Warnings last 2 seconds (a repeated warning restarts the timer).
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 2000);
    return () => clearTimeout(timer);
  }, [error]);

  const start = (id: string) => {
    const existing = entries.find((e) => e.id === id);
    setDate(existing ? formatDate(existing.date) : formatDate(todayIso()));
    setAmount(existing ? formatTyped(String(existing.amount)) : '');
    setEditingId(id);
    setError('');
  };
  const finish = () => {
    setEditingId(null);
    setError('');
  };

  /** Saves every valid change at once, as the web does. */
  const autoSave = (nextDate: string, nextAmount: string) => {
    if (!editingId) return;
    const result = checkEntry(note, editingId, parseDateInput(nextDate), nextAmount);
    if (result.kind === 'error') setError(result.message);
    else setError('');
    if (result.kind !== 'ok') return;
    const iso = parseDateInput(nextDate);
    if (!iso) return;
    const saved = saveEntry(note, editingId, iso, result.amount);
    onChange(saved.note);
    setEditingId(saved.id);
  };

  const onAmount = (text: string) => {
    const formatted = formatTyped(text);
    setAmount(formatted);
    autoSave(date, formatted);
  };
  const onDate = (text: string) => {
    setDate(text);
    autoSave(text, amount);
  };

  const rows = editingId === 'new' ? [...entries, { id: 'new', date: '', amount: 0 }] : entries;

  return (
    <NoteShell label="Disbursement note">
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.label}>Total Sanction Amount :-</Text>
          <Text style={styles.big}>{sanction != null ? money(sanction) : '—'}</Text>
        </View>
        {sanction != null ? (
          <View style={styles.headerRow}>
            <Text style={styles.small}>Remaining :-</Text>
            <Text style={styles.remaining}>{money(remaining)}</Text>
          </View>
        ) : null}
      </View>

      {sanction != null ? (
        <View style={styles.table}>
          <RuleRow>
            <Text style={[styles.head, styles.date]}>Date</Text>
            <Text style={[styles.head, styles.amount]}>Amount</Text>
            <View style={styles.action} />
          </RuleRow>

          {rows.map((e) =>
            editingId === e.id ? (
              <RuleRow key="editing">
                <TextInput
                  accessibilityLabel="Date"
                  value={date}
                  onChangeText={onDate}
                  placeholder="dd/mm/yyyy"
                  placeholderTextColor="rgba(43,26,2,0.45)"
                  style={[styles.input, styles.date]}
                />
                <TextInput
                  accessibilityLabel="Amount"
                  autoFocus
                  value={amount}
                  onChangeText={onAmount}
                  onSubmitEditing={finish}
                  keyboardType="decimal-pad"
                  placeholder="Amount"
                  placeholderTextColor="rgba(43,26,2,0.45)"
                  style={[styles.input, styles.amount]}
                />
                <View style={styles.action}>
                  {e.id !== 'new' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Delete entry"
                      hitSlop={12}
                      onPress={() => {
                        onChange(removeEntry(note, e.id));
                        finish();
                      }}
                    >
                      <Trash2 size={14} color={palette.danger} />
                    </Pressable>
                  ) : null}
                </View>
              </RuleRow>
            ) : (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={`Edit entry ${formatDate(e.date)} ${money(e.amount)}`}
                disabled={editingId !== null}
                onPress={() => start(e.id)}
              >
                <RuleRow>
                  <Text style={[styles.cell, styles.date]}>{formatDate(e.date)}</Text>
                  <Text style={[styles.cell, styles.amount]}>{money(e.amount)}</Text>
                  <View style={styles.action} />
                </RuleRow>
              </Pressable>
            ),
          )}

          {editingId === null && remaining > 0 ? (
            <RuleRow>
              <LinkButton title="+ Add" onPress={() => start('new')} />
            </RuleRow>
          ) : null}

          {error ? (
            <RuleRow>
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            </RuleRow>
          ) : null}

          <RuleRow />
          <RuleRow last>
            <Text style={[styles.head, styles.date]}>Total</Text>
            <Text style={[styles.head, styles.amount]}>{money(disbTotal(note))}</Text>
            <View style={styles.action} />
          </RuleRow>
        </View>
      ) : (
        <Text style={styles.hint}>
          Enter the final sanction amount (Sanction tab, Final) first.
        </Text>
      )}
    </NoteShell>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  label: { fontSize: 12.5, color: palette.link, fontWeight: '600' },
  big: { fontSize: 15, fontWeight: '800', color: palette.link },
  small: { fontSize: 11.5, color: palette.link, fontWeight: '600' },
  remaining: { fontSize: 12, fontWeight: '800', color: palette.link },
  table: {
    backgroundColor: palette.panel,
    borderTopWidth: 1,
    borderTopColor: palette.panelEdge,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  head: { fontSize: 12, fontWeight: '700', color: palette.link },
  cell: { fontSize: 12, color: palette.link },
  date: { flex: 1 },
  amount: { flex: 1 },
  action: { width: 26, alignItems: 'center' },
  input: {
    minHeight: 30,
    fontSize: 12,
    color: palette.ink,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
    paddingVertical: 2,
  },
  error: { fontSize: 11.5, color: palette.danger, fontWeight: '600' },
  hint: { fontSize: 12, color: palette.inkSoft, padding: 16 },
});
