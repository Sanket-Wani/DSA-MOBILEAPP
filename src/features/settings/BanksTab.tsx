import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listAccountHolders } from '@/api/banking';
import { toAppError } from '@/api/errors';
import {
  createSettingsBank,
  deleteSettingsBank,
  listSettingsBanks,
  updateSettingsBank,
  type SettingsBank,
} from '@/api/settings';
import {
  AlertBar,
  ConfirmSheet,
  ScrollTable,
  SelectField,
  SIZE,
  SuggestField,
  TextField,
  type Column,
} from '@/design/compact';
import { Button, Sheet, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';

import {
  BANK_NAMES,
  EMPTY_BANK,
  NOTICE_ADDED,
  NOTICE_DELETED,
  NOTICE_UPDATED,
  bodyOf,
  formOf,
  identityChanged,
  inUse,
  typeLabel,
  usedByText,
  type BankForm,
} from './logic';

const KEY = ['settings', 'banks'] as const;

/** Settings > Banks: the one list of bank accounts for the whole app. */
export function BanksTab() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const banks = useQuery({ queryKey: KEY, queryFn: () => listSettingsBanks() });
  const holdersQuery = useQuery({
    queryKey: ['settings', 'holders'],
    queryFn: () => listAccountHolders(),
  });
  const holders = useMemo(() => (holdersQuery.data ?? []).map((h) => h.name), [holdersQuery.data]);

  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<SettingsBank | 'new' | null>(null);
  const [form, setForm] = useState<BankForm>(EMPTY_BANK);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SettingsBank | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const edited = editing && editing !== 'new' ? editing : null;
  const set = <K extends keyof BankForm>(k: K, v: BankForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const reload = () => client.invalidateQueries({ queryKey: ['settings'] });

  const openNew = () => {
    setForm(EMPTY_BANK);
    setFormError(null);
    setEditing('new');
  };
  const openEdit = (b: SettingsBank) => {
    setForm(formOf(b));
    setFormError(null);
    setEditing(b);
  };

  const save = useMutation({
    mutationFn: () =>
      editing === 'new' || editing === null
        ? createSettingsBank(bodyOf(form))
        : updateSettingsBank(editing.id, bodyOf(form)),
    onSuccess: () => {
      setNotice(editing === 'new' ? NOTICE_ADDED : NOTICE_UPDATED);
      setEditing(null);
      void reload();
    },
    onError: (e) => setFormError(toAppError(e).message || 'Could not save the bank.'),
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteSettingsBank(id),
    onSuccess: () => {
      setNotice(NOTICE_DELETED);
      setDeleting(null);
      void reload();
    },
    onError: (e) => setDeleteError(toAppError(e).message || 'Could not delete the bank.'),
  });

  const dash = <Text style={styles.dash}>—</Text>;
  const columns: Column<SettingsBank>[] = [
    {
      key: 'name',
      title: 'Shown as',
      width: 170,
      render: (b) => <Text style={styles.strong}>{b.account_name}</Text>,
    },
    {
      key: 'bank',
      title: 'Bank',
      width: 130,
      render: (b) => <Text style={styles.cell}>{b.bank_name}</Text>,
    },
    {
      key: 'branch',
      title: 'Branch',
      width: 120,
      render: (b) => (b.branch ? <Text style={styles.cell}>{b.branch}</Text> : dash),
    },
    {
      key: 'type',
      title: 'Type',
      width: 80,
      render: (b) =>
        typeLabel(b.account_type) ? (
          <Text style={styles.cell}>{typeLabel(b.account_type)}</Text>
        ) : (
          dash
        ),
    },
    {
      key: 'no',
      title: 'Account no.',
      width: 130,
      render: (b) => <Text style={styles.cell}>{b.account_number}</Text>,
    },
    {
      key: 'ifsc',
      title: 'IFSC',
      width: 110,
      render: (b) => <Text style={styles.cell}>{b.ifsc_code}</Text>,
    },
    {
      key: 'holder',
      title: 'Account holder',
      width: 150,
      render: (b) =>
        b.account_holder_name ? <Text style={styles.cell}>{b.account_holder_name}</Text> : dash,
    },
    {
      key: 'actions',
      title: 'Actions',
      width: 110,
      render: (b) => (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${b.account_name}`}
            onPress={() => openEdit(b)}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Pencil size={14} color={theme.colors.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${b.account_name}`}
            accessibilityHint={inUse(b) ? `Cannot delete: used by ${usedByText(b)}` : 'Delete bank'}
            accessibilityState={{ disabled: inUse(b) }}
            disabled={inUse(b)}
            onPress={() => {
              setDeleteError(null);
              setDeleting(b);
            }}
            hitSlop={8}
            style={[styles.iconBtn, inUse(b) && styles.dim]}
          >
            <Trash2 size={14} color="#b91c1c" />
          </Pressable>
        </View>
      ),
    },
  ];

  const used = (b: SettingsBank) => (inUse(b) ? usedByText(b) : null);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Banks
        </Text>
        <Text style={styles.subtitle}>
          One list for the whole app. These banks appear in Banking and in Invoices → Remarks →
          Amount Credited → Bank. Editing a bank here updates it in both places.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add Bank"
        onPress={openNew}
        style={styles.add}
      >
        <Plus size={16} color="#ffffff" />
        <Text style={styles.addText}>Add Bank</Text>
      </Pressable>

      {notice ? (
        <AlertBar tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      <StateView
        isLoading={banks.isPending}
        error={banks.error}
        onRetry={() => void banks.refetch()}
        isEmpty={(banks.data ?? []).length === 0}
        emptyTitle={'No banks yet. Click "Add Bank" to add the first one.'}
      >
        <ScrollTable columns={columns} rows={banks.data ?? []} rowKey={(b) => String(b.id)} />
        {(banks.data ?? []).filter(inUse).map((b) => (
          <Text key={b.id} style={styles.used}>
            {b.account_name} cannot be deleted: used by {used(b)}.
          </Text>
        ))}
      </StateView>

      <Sheet
        visible={editing !== null}
        title={editing === 'new' ? 'Add Bank' : 'Edit Bank'}
        onClose={() => !save.isPending && setEditing(null)}
      >
        <ScrollView
          style={styles.formScroll}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          <View style={styles.form}>
            {formError ? (
              <AlertBar tone="danger" message={formError} onDismiss={() => setFormError(null)} />
            ) : null}
            {identityChanged(edited, form) ? (
              <View style={styles.warning}>
                <Text style={styles.warningText}>
                  This bank has {edited?.transactions} imported transactions. They are kept, but
                  statements uploaded from now on are checked against the new account number and
                  IFSC.
                </Text>
              </View>
            ) : null}
            <TextField
              label="Shown as"
              value={form.account_name}
              onChangeText={(v) => set('account_name', v)}
            />
            <Text style={styles.hint}>
              The name in the Amount Credited → Bank dropdown. Leave empty to generate it from the
              bank name.
            </Text>
            <SuggestField
              label="Bank name *"
              options={BANK_NAMES}
              value={form.bank_name}
              onChangeText={(v) => set('bank_name', v)}
            />
            <TextField
              label="Branch *"
              value={form.branch}
              onChangeText={(v) => set('branch', v)}
            />
            <SelectField
              label="Account type *"
              value={form.account_type}
              options={[
                { value: 'CA', label: 'Current (CA)' },
                { value: 'Saving', label: 'Savings' },
              ]}
              onChange={(v) => set('account_type', v as 'CA' | 'Saving')}
            />
            <SuggestField
              label="Account holder *"
              options={holders}
              value={form.account_holder_name}
              onChangeText={(v) => set('account_holder_name', v)}
            />
            <TextField
              label="Account number *"
              value={form.account_number}
              autoCapitalize="characters"
              autoCorrect={false}
              onChangeText={(v) => set('account_number', v)}
            />
            <TextField
              label="IFSC code *"
              value={form.ifsc_code}
              maxLength={11}
              autoCapitalize="characters"
              autoCorrect={false}
              onChangeText={(v) => set('ifsc_code', v)}
            />
          </View>
        </ScrollView>
        <Button
          title={editing === 'new' ? 'Add Bank' : 'Save Changes'}
          loading={save.isPending}
          disabled={save.isPending}
          onPress={() => {
            setFormError(null);
            save.mutate();
          }}
        />
      </Sheet>

      <ConfirmSheet
        visible={deleting !== null}
        title="Delete Bank"
        confirmLabel="Delete Bank"
        destructive
        busy={remove.isPending}
        error={deleteError}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      >
        <Text>
          Delete <Text style={styles.strong}>{deleting?.account_name}</Text> (
          {deleting?.account_number}
          )? It disappears from Banking and from the Amount Credited → Bank dropdown. This bank is
          not used by any transaction or payment.
        </Text>
      </ConfirmSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 4 },
  title: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, lineHeight: 17 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: theme.colors.actionPrimary,
  },
  addText: { fontSize: SIZE.text, fontWeight: '600', color: '#ffffff' },
  strong: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  cell: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  dash: { fontSize: SIZE.text, color: '#94a3b8' },
  actions: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  dim: { opacity: 0.4 },
  used: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  formScroll: { maxHeight: 380 },
  form: { gap: 10 },
  hint: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  warning: {
    padding: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 8,
  },
  warningText: { fontSize: SIZE.textSmall, color: '#92400e' },
});
