import { useRouter } from 'expo-router';
import { Building2, Check, Plus, RefreshCw, Upload, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createAccountHolder, createBankAccount, type BankAccount } from '@/api/banking';
import { toAppError } from '@/api/errors';
import { AlertBar, ScrollTable, SelectField, SIZE, TextField, type Column } from '@/design/compact';
import { Button, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';

import { bankingKeys, useAccountHolders, useBankAccounts } from './hooks';
import {
  ACCOUNT_TYPES,
  EMPTY_BANK_FORM,
  MONTH_ABBR,
  OTHER_BANKS,
  OTHER_BANK_VALUE,
  SUPPORTED_BANKS,
  accountTypeLabel,
  accountsOfHolder,
  holderTabs,
  isFutureMonth,
  monthDetails,
  validateBankForm,
  ymOf,
  type MonthDetails,
  type NewBankForm,
} from './logic';
import { UploadStatementSheet } from './UploadStatementSheet';

const ADD_HOLDER = '__add_new__';
const BANK_OPTIONS = [...SUPPORTED_BANKS, ...OTHER_BANKS, OTHER_BANK_VALUE].map((b) => ({
  value: b,
  label: b === OTHER_BANK_VALUE ? 'Other Bank...' : b,
}));
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** More > Banking: registered bank accounts and their monthly statement status. */
export function BankingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const client = useQueryClient();
  const accountsQuery = useBankAccounts();
  const holdersQuery = useAccountHolders();
  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const holders = useMemo(() => holdersQuery.data ?? [], [holdersQuery.data]);

  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [holderFilter, setHolderFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<NewBankForm>(EMPTY_BANK_FORM);
  const [addingHolder, setAddingHolder] = useState(false);
  const [newHolder, setNewHolder] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const selected = accounts.find((a) => a.id === selectedId) ?? null;
  const yearNum = Number(year) || new Date().getFullYear();
  const filtered = accountsOfHolder(accounts, holderFilter);
  const tabs = holderTabs(holders, accounts);
  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 2, y - 1, y, y + 1].map(String);
  }, []);

  const refresh = () => client.invalidateQueries({ queryKey: bankingKeys.all });

  const resetForm = () => {
    setForm(EMPTY_BANK_FORM);
    setAddingHolder(false);
    setNewHolder('');
    setFormError(null);
  };
  const toggleAdd = () => {
    if (adding) {
      setAdding(false);
      resetForm();
    } else {
      setAdding(true);
      setFormError(null);
    }
  };
  const set = <K extends keyof NewBankForm>(key: K, value: NewBankForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const saveHolder = useMutation({
    mutationFn: () => createAccountHolder(newHolder.trim()),
    onSuccess: (h) => {
      set('holder', h.name);
      setAddingHolder(false);
      setNewHolder('');
      void client.invalidateQueries({ queryKey: bankingKeys.holders });
    },
    onError: (e) => setFormError(toAppError(e).message || 'Failed to save account holder.'),
  });

  const saveAccount = useMutation({
    mutationFn: (body: Parameters<typeof createBankAccount>[0]) => createBankAccount(body),
    onSuccess: (a) => {
      setSuccess(`Bank account "${a.bank_name} - ${a.account_number}" registered successfully.`);
      setAdding(false);
      resetForm();
      void refresh();
    },
    onError: (e) => setFormError(toAppError(e).message || 'Failed to register bank account.'),
  });

  const submitHolder = () => {
    if (!newHolder.trim()) {
      setFormError('Please enter Account Holder Name.');
      return;
    }
    setFormError(null);
    saveHolder.mutate();
  };
  const submitAccount = () => {
    setFormError(null);
    const result = validateBankForm(form);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    saveAccount.mutate(result.body);
  };

  const openTransactions = (accountId: number, ym: string) =>
    router.push({
      pathname: '/more/banking-transactions',
      params: { accountId: String(accountId), ym },
    });

  const columns: Column<BankAccount>[] = [
    {
      key: 'bank',
      title: 'Bank name',
      width: 130,
      render: (a) => (
        <View style={styles.stack}>
          <Text numberOfLines={1} style={styles.strong}>
            {a.bank_name}
          </Text>
          <Text numberOfLines={1} style={styles.sub}>
            {a.branch}
          </Text>
        </View>
      ),
    },
    {
      key: 'type',
      title: 'Account Type',
      width: 86,
      render: (a) => (
        <Text style={a.account_type === 'CA' ? styles.badgeInfo : styles.badgeNeutral}>
          {accountTypeLabel(a.account_type)}
        </Text>
      ),
    },
    {
      key: 'no',
      title: 'Account no.',
      width: 132,
      render: (a) => (
        <View style={styles.stack}>
          <Text style={[styles.strong, styles.mono]}>{a.account_number}</Text>
          <Text style={[styles.sub, styles.mono]}>IFSC: {a.ifsc_code}</Text>
        </View>
      ),
    },
    ...(holderFilter === 'all'
      ? [
          {
            key: 'holder',
            title: 'Account Holder Name',
            width: 140,
            render: (a: BankAccount) => (
              <Text numberOfLines={2} style={styles.holder}>
                {a.account_holder_name}
              </Text>
            ),
          } satisfies Column<BankAccount>,
        ]
      : []),
    ...MONTHS.map<Column<BankAccount>>((m) => ({
      key: `m${m}`,
      title: `${yearNum} ${MONTH_ABBR[m - 1]}`,
      width: 74,
      render: (a) => (
        <MonthCell
          future={isFutureMonth(yearNum, m)}
          details={monthDetails(a, yearNum, m)}
          label={`${yearNum} ${MONTH_ABBR[m - 1]}`}
          onPress={() => openTransactions(a.id, ymOf(yearNum, m))}
        />
      ),
    })),
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Banking
        </Text>
        <Text style={styles.subtitle}>
          Manage registered bank accounts and view monthly statement submission status.
        </Text>
      </View>

      <View style={styles.toolbar}>
        <SelectField
          label="Select Calendar Year"
          variant="filter"
          value={year}
          options={years.map((y) => ({ value: y, label: y }))}
          onChange={setYear}
        />
        <View style={styles.buttons}>
          {selected ? (
            <ToolButton
              label="Upload Statement"
              primary
              icon={<Upload size={14} color="#ffffff" />}
              onPress={() => setUploadOpen(true)}
            />
          ) : null}
          <ToolButton
            label="Refresh"
            icon={<RefreshCw size={14} color={theme.colors.textPrimary} />}
            disabled={accountsQuery.isFetching}
            onPress={() => void refresh()}
          />
          <ToolButton
            label={adding ? 'Close Form' : 'Add Bank'}
            primary={!adding}
            icon={
              adding ? (
                <X size={14} color={theme.colors.textPrimary} />
              ) : (
                <Plus size={14} color="#ffffff" />
              )
            }
            onPress={toggleAdd}
          />
        </View>
      </View>

      {success ? (
        <AlertBar tone="success" message={success} onDismiss={() => setSuccess(null)} />
      ) : null}

      {adding ? (
        <View style={styles.form}>
          <View style={styles.formHead}>
            <Text style={styles.formBadge}>New Bank Account</Text>
            <Text style={styles.sub}>
              Fill in the 6 required account details and tap Save Bank.
            </Text>
          </View>
          {formError ? (
            <AlertBar tone="danger" message={formError} onDismiss={() => setFormError(null)} />
          ) : null}
          <SelectField
            label="Bank Name *"
            value={form.bankName}
            options={[{ value: '', label: '-- Select Bank --' }, ...BANK_OPTIONS]}
            onChange={(v) => setForm((f) => ({ ...f, bankName: v, customBankName: '' }))}
          />
          {form.bankName === OTHER_BANK_VALUE ? (
            <TextField
              label="Specify Bank Name"
              value={form.customBankName}
              onChangeText={(v) => set('customBankName', v)}
            />
          ) : null}
          <TextField
            label="Bank Branch *"
            value={form.branch}
            onChangeText={(v) => set('branch', v)}
          />
          <SelectField
            label="Account Type *"
            value={form.accountType}
            options={ACCOUNT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            onChange={(v) => set('accountType', v as 'CA' | 'Saving')}
          />
          <TextField
            label="IFSC Code *"
            value={form.ifsc}
            onChangeText={(v) => set('ifsc', v.toUpperCase())}
            maxLength={11}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <TextField
            label="Account Number *"
            value={form.accountNumber}
            onChangeText={(v) => set('accountNumber', v)}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          {!addingHolder ? (
            <SelectField
              label="Account Holder Name *"
              value={form.holder}
              options={[
                { value: '', label: '-- Select Account Holder --' },
                ...holders.map((h) => ({ value: h.name, label: h.name })),
                { value: ADD_HOLDER, label: '+ Add Account Holder' },
              ]}
              onChange={(v) => {
                if (v === ADD_HOLDER) {
                  setAddingHolder(true);
                  setNewHolder('');
                } else set('holder', v);
              }}
            />
          ) : (
            <View style={styles.holderNew}>
              <TextField
                label="New Account Holder Name"
                value={newHolder}
                onChangeText={setNewHolder}
              />
              <View style={styles.pair}>
                <View style={styles.pairItem}>
                  <Button
                    compact
                    title={saveHolder.isPending ? 'Saving...' : 'Save'}
                    disabled={saveHolder.isPending}
                    onPress={submitHolder}
                  />
                </View>
                <View style={styles.pairItem}>
                  <Button
                    compact
                    variant="secondary"
                    title="Cancel"
                    onPress={() => {
                      setAddingHolder(false);
                      setNewHolder('');
                    }}
                  />
                </View>
              </View>
            </View>
          )}
          <View style={styles.pair}>
            <View style={styles.pairItem}>
              <Button
                compact
                variant="secondary"
                title="Reset"
                disabled={saveAccount.isPending}
                onPress={resetForm}
              />
            </View>
            <View style={styles.pairItem}>
              <Button
                compact
                title={saveAccount.isPending ? 'Saving Bank...' : 'Save Bank'}
                loading={saveAccount.isPending}
                disabled={saveAccount.isPending}
                onPress={submitAccount}
              />
            </View>
          </View>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        <Tab
          label="All"
          count={accounts.length}
          active={holderFilter === 'all'}
          onPress={() => {
            setHolderFilter('all');
          }}
        />
        {tabs.map((name) => (
          <Tab
            key={name}
            label={name}
            count={accountsOfHolder(accounts, name).length}
            active={holderFilter.trim().toLowerCase() === name.trim().toLowerCase()}
            onPress={() => {
              setHolderFilter(name);
              if (
                selected &&
                selected.account_holder_name.trim().toLowerCase() !== name.trim().toLowerCase()
              ) {
                setSelectedId(null);
              }
            }}
          />
        ))}
      </ScrollView>

      <StateView
        isLoading={accountsQuery.isPending}
        error={accountsQuery.error}
        onRetry={() => void accountsQuery.refetch()}
      >
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Building2 size={36} color={theme.colors.textTertiary} strokeWidth={1.5} />
            <Text style={styles.emptyTitle}>
              {holderFilter === 'all'
                ? 'No Bank Accounts Added Yet'
                : `No Bank Accounts for "${holderFilter}"`}
            </Text>
            <Text style={styles.sub}>
              {holderFilter === 'all'
                ? 'Tap "Add Bank" above to register your first bank account in the system.'
                : 'Switch tabs or tap "Add Bank" to register a bank account under this account holder.'}
            </Text>
            <Button compact title="Add Bank" onPress={() => setAdding(true)} />
          </View>
        ) : (
          <ScrollTable
            columns={columns}
            rows={filtered}
            rowKey={(a) => String(a.id)}
            onRowPress={(a) => setSelectedId((id) => (id === a.id ? null : a.id))}
            rowAccessibilityLabel={(a) => `${a.bank_name} ${a.account_number}`}
            rowStyle={(a) => (a.id === selectedId ? { backgroundColor: '#f0f7ff' } : {})}
          />
        )}
      </StateView>

      {selected ? (
        <UploadStatementSheet
          account={selected}
          visible={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onUploaded={() => void refresh()}
          onSeeTransactions={(ym) =>
            openTransactions(selected.id, ym ?? ymOf(yearNum, new Date().getMonth() + 1))
          }
        />
      ) : null}
    </ScrollView>
  );
}

/** One month of one account: tinted cell, a checkbox mark and a progress bar, like the web. */
function MonthCell({
  future,
  details,
  label,
  onPress,
}: {
  future: boolean;
  details: MonthDetails;
  label: string;
  onPress: () => void;
}) {
  const { status, progress } = details;
  const tint = future
    ? 'transparent'
    : status === 'complete'
      ? theme.colors.successBg
      : status === 'unuploaded'
        ? '#f1f5f9'
        : theme.colors.dangerBg;
  const mark =
    status === 'complete' ? '#15803d' : status === 'partially_complete' ? '#b91c1c' : null;
  const pct = status === 'complete' ? 100 : Math.min(100, Math.max(0, progress));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View transactions for ${label}`}
      onPress={onPress}
      hitSlop={4}
      style={[styles.month, { backgroundColor: tint }]}
    >
      {!future && status !== 'unuploaded' ? (
        <>
          <View
            style={[
              styles.mark,
              mark
                ? { backgroundColor: mark }
                : { backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#b91c1c' },
            ]}
          >
            {mark ? <Check size={12} color="#ffffff" strokeWidth={3} /> : null}
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${pct}%` }]} />
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

function Tab({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive]}
    >
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
      <Text style={[styles.count, active && styles.countActive]}>{count}</Text>
    </Pressable>
  );
}

function ToolButton({
  label,
  icon,
  onPress,
  primary,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.tool, primary && styles.toolPrimary, disabled && styles.dim]}
    >
      {icon}
      <Text style={[styles.toolText, primary && styles.toolTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 2 },
  title: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  toolbar: { gap: 10 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  toolPrimary: {
    backgroundColor: theme.colors.actionPrimary,
    borderColor: theme.colors.actionPrimary,
  },
  toolText: { fontSize: SIZE.text, fontWeight: '500', color: theme.colors.textPrimary },
  toolTextPrimary: { color: '#ffffff' },
  dim: { opacity: 0.5 },
  form: {
    gap: 10,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
  },
  formHead: { gap: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#cbd5e1' },
  formBadge: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: 'hidden',
  },
  holderNew: { gap: 6 },
  pair: { flexDirection: 'row', gap: 8 },
  pairItem: { flex: 1 },
  tabs: { gap: 8, paddingVertical: 2 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  tabActive: {
    backgroundColor: theme.colors.actionPrimary,
    borderColor: theme.colors.actionPrimary,
  },
  tabText: { fontSize: SIZE.text, fontWeight: '500', color: theme.colors.textPrimary },
  tabTextActive: { color: '#ffffff' },
  count: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  countActive: { color: theme.colors.textPrimary },
  stack: { gap: 2 },
  strong: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  sub: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  mono: { fontFamily: 'monospace' },
  holder: { fontSize: SIZE.text, fontWeight: '500', color: theme.colors.textPrimary },
  badgeInfo: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '600',
    color: '#1d4ed8',
    backgroundColor: '#dbeafe',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  badgeNeutral: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  month: {
    minHeight: 44,
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  mark: {
    width: 18,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    width: 28,
    height: 3.5,
    marginTop: 3.5,
    borderRadius: 2,
    backgroundColor: '#0f172a',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#16a34a', borderRadius: 2 },
  empty: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
});
