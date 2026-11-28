import { Check, Plus, Trash2, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { toAppError } from '@/api/errors';
import type { MasterData } from '@/api/masterData';
import { AlertBar, SelectField, TextField } from '@/design/compact';
import { Button, Sheet, Text } from '@/design/components';
import { formatDate } from '@/lib/format';

import {
  createdMessage,
  deletedMessage,
  displayFileId,
  emptyBankRow,
  missingFields,
  missingMessage,
  toPayload,
  updatedMessage,
  type FormState,
} from '../formState';
import { useFileMutations, usePreviewFileId } from '../hooks';
import { palette } from '../palette';
import { FORM_COLUMN, SIZE } from '../layout';
import { SAMPLE_SAVE_MESSAGE, isSampleFile, isSampleSave } from '../sampleData';

export type EntryFormProps = {
  master: MasterData;
  /** Initial values: defaults for a new file, the record's values when editing. */
  initial: FormState;
  /** Set when editing an existing file. */
  editingId?: string;
  /** Called after a successful save or delete with the message to show on the list. */
  onDone: (message: string) => void;
};

/** Fallback shown when the server cannot preview the id (the web's wording). */
function fallbackId(master: MasterData, productId: string, count: number): string {
  const yr = String(new Date().getFullYear()).slice(-2);
  const acr = (master.products.find((p) => String(p.id) === productId)?.acronym || 'GEN')
    .toUpperCase()
    .trim();
  const code = acr.length === 2 ? `${acr}X` : acr.slice(0, 3);
  return count > 1 ? `${yr}${code}... (${count} files)` : `${yr}${code}...`;
}

/**
 * New File Entry / Edit form. One component for both: the only differences are the initial values,
 * the button label ("Save" / "Update"), the read-only File id and "Delete File" (edit only).
 */
export function EntryForm({ master, initial, editingId, onDone }: EntryFormProps) {
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { create, update, remove } = useFileMutations();
  const busy = create.isPending || update.isPending || remove.isPending;

  const preview = usePreviewFileId(form.productId, form.banks.length, !editingId);
  const fileId = editingId
    ? displayFileId(editingId)
    : preview.data
      ? displayFileId(preview.data)
      : form.productId
        ? preview.isError
          ? fallbackId(master, form.productId, form.banks.length)
          : ''
        : '';

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const setBank = (i: number, patch: Partial<FormState['banks'][number]>) =>
    setForm((f) => ({ ...f, banks: f.banks.map((b, k) => (k === i ? { ...b, ...patch } : b)) }));

  const bankOptions = master.banks.map((b) => ({ value: String(b.id), label: b.bank_name }));

  const save = async () => {
    setError(null);
    const missing = missingFields(form);
    if (missing.length > 0) {
      setError(missingMessage(missing));
      return;
    }
    if (isSampleSave(form, editingId)) {
      setError(SAMPLE_SAVE_MESSAGE);
      return;
    }
    try {
      if (editingId) {
        await update.mutateAsync({ id: editingId, payload: toPayload(form) });
        onDone(updatedMessage(editingId));
      } else {
        const result = await create.mutateAsync(toPayload(form));
        onDone(createdMessage(result.ids));
      }
    } catch (e) {
      setError(toAppError(e).message || 'Failed to save file');
    }
  };

  const doDelete = async () => {
    if (!editingId) return;
    setConfirmDelete(false);
    if (isSampleFile(editingId)) {
      setError(SAMPLE_SAVE_MESSAGE);
      return;
    }
    try {
      const message = await remove.mutateAsync(editingId);
      onDone(message || deletedMessage(editingId));
    } catch (e) {
      setError(toAppError(e).message || 'Failed to delete file');
    }
  };

  return (
    <View
      style={styles.form}
      accessibilityLabel={editingId ? 'Edit file form' : 'New file entry form'}
    >
      {error ? <AlertBar tone="danger" message={error} /> : null}

      {/* The web's columns side by side (File, Client, Firm, Bank, actions); scroll sideways if they do not fit. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.columns}
      >
        <Column width={FORM_COLUMN.file}>
          <SelectField
            label="Product"
            value={form.productId}
            options={master.products.map((p) => ({
              value: String(p.id),
              label: `${p.acronym} - ${p.name}`,
            }))}
            onChange={(v) => set('productId', v)}
          />
          <TextField label="Date" readOnly value={formatDate(form.loginDate)} />
          <TextField label="File id" readOnly value={fileId} />
        </Column>

        <Column width={FORM_COLUMN.client}>
          <TextField
            label="Company name"
            value={form.companyName}
            onChangeText={(v) => set('companyName', v)}
          />
          <TextField
            label="Client name"
            value={form.clientName}
            onChangeText={(v) => set('clientName', v)}
          />
          <TextField
            label="GSTN"
            value={form.gstNo}
            maxLength={15}
            autoCapitalize="characters"
            autoCorrect={false}
            onChangeText={(v) => set('gstNo', v.toUpperCase())}
          />
        </Column>

        <Column width={FORM_COLUMN.firm}>
          <View style={styles.pair}>
            <View style={styles.half}>
              <SelectField
                label="Firm"
                value={form.firmId}
                options={master.firms.map((f) => ({ value: String(f.id), label: f.firm_name }))}
                onChange={(v) => set('firmId', v)}
              />
            </View>
            <View style={styles.half}>
              <TextField label="Code" value={form.code} onChangeText={(v) => set('code', v)} />
            </View>
          </View>
          <SelectField
            label="Sales member"
            value={form.salesMemberId}
            options={master.salesMembers.map((s) => ({ value: String(s.id), label: s.name }))}
            onChange={(v) => set('salesMemberId', v)}
          />
          <TextField
            label="Case source"
            value={form.source}
            onChangeText={(v) => set('source', v)}
          />
        </Column>

        <Column width={FORM_COLUMN.bank}>
          {form.banks.map((b, i) => (
            <View key={i} style={styles.bank}>
              <SelectField
                label="Bank"
                value={b.bank_id}
                options={bankOptions}
                onChange={(v) => setBank(i, { bank_id: v })}
              />
              <TextField
                label="Bank member"
                value={b.bank_manager_name}
                onChangeText={(v) => setBank(i, { bank_manager_name: v })}
              />
              <View style={styles.bankActions}>
                {i > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove this bank"
                    onPress={() =>
                      set(
                        'banks',
                        form.banks.filter((_, k) => k !== i),
                      )
                    }
                    style={styles.removeBank}
                    hitSlop={8}
                  >
                    <X size={13} color="#b91c1c" />
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                ) : null}
                {i === form.banks.length - 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add another bank"
                    onPress={() => set('banks', [...form.banks, emptyBankRow(master)])}
                    style={styles.addBank}
                    hitSlop={8}
                  >
                    <Plus size={13} color={palette.formBar} />
                    <Text style={styles.addText}>Add Bank</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </Column>

        <Column width={FORM_COLUMN.actions}>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editingId ? 'Update' : 'Save'}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={save}
              style={[styles.save, busy && styles.busy]}
            >
              <Check size={15} color="#ffffff" />
              <Text style={styles.saveText}>{editingId ? 'Update' : 'Save'}</Text>
            </Pressable>
            {editingId ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete File"
                disabled={busy}
                onPress={() => setConfirmDelete(true)}
                style={styles.delete}
              >
                <Trash2 size={14} color={palette.danger} />
                <Text style={styles.deleteText}>Delete File</Text>
              </Pressable>
            ) : null}
          </View>
        </Column>
      </ScrollView>

      <Sheet visible={confirmDelete} title="Delete File" onClose={() => setConfirmDelete(false)}>
        <Text style={{ fontSize: SIZE.text }}>
          Delete file {editingId ? displayFileId(editingId) : ''}? This cannot be undone.
        </Text>
        <Button title="Delete" variant="destructive" onPress={doDelete} />
      </Sheet>
    </View>
  );
}

function Column({ width, children }: { width: number; children: ReactNode }) {
  return <View style={[styles.column, { width }]}>{children}</View>;
}

const styles = StyleSheet.create({
  columns: { gap: 16, paddingRight: 4, paddingBottom: 6 },
  column: { gap: 12 },
  form: {
    gap: 12,
    padding: SIZE.pad,
    paddingTop: 14,
    backgroundColor: palette.formBg,
    borderTopWidth: 3,
    borderTopColor: palette.formBar,
    borderRadius: 4,
  },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  bank: { gap: 12 },
  bankActions: { flexDirection: 'row', gap: 8 },
  removeBank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: SIZE.control,
    paddingHorizontal: 8,
  },
  removeText: { fontSize: SIZE.textSmall, fontWeight: '600', color: '#b91c1c' },
  addBank: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: SIZE.control,
    borderWidth: 1,
    borderColor: palette.fieldBorder,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  addText: { fontSize: SIZE.textSmall, fontWeight: '600', color: palette.formBar },
  actions: { gap: 10 },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: SIZE.control + 2,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: palette.formBar,
  },
  busy: { opacity: 0.6 },
  saveText: { color: '#ffffff', fontWeight: '600', fontSize: SIZE.text },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: SIZE.control + 2,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    borderRadius: 8,
  },
  deleteText: { color: palette.danger, fontWeight: '600', fontSize: SIZE.textSmall },
});
