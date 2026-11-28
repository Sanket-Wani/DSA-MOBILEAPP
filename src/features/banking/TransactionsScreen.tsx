import { useLocalSearchParams } from 'expo-router';
import { AlertCircle, Check, FileText, Pencil, Plus, RefreshCw } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  saveLedgerHead,
  saveRemarks,
  saveTransactionInvoice,
  type AccountTransactions,
  type BankTransaction,
} from '@/api/banking';
import { toAppError } from '@/api/errors';
import { AlertBar, ScrollTable, SelectField, SIZE, type Column } from '@/design/compact';
import { Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';

import {
  bankingKeys,
  useBankAccounts,
  useInvoiceOptions,
  useInvoiceSuggestions,
  useTransactions,
} from './hooks';
import { InvoicePickerSheet } from './InvoicePickerSheet';
import { LedgerHeadSheet } from './LedgerHeadSheet';
import {
  accountTypeLabel,
  formatAmount,
  formatDisplayDate,
  formatMonthDisplay,
  transactionTotals,
  ymOf,
} from './logic';

const SAVE_DEBOUNCE_MS = 600;

type SaveState = 'saving' | 'saved' | 'error';

/** More > Banking > a month's transactions: remarks, ledger head and linked invoice per row. */
export function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const params = useLocalSearchParams<{ accountId?: string; ym?: string }>();
  const accountId = Number(params.accountId);
  const accounts = useBankAccounts();
  const account = accounts.data?.find((a) => a.id === accountId) ?? null;

  const now = new Date();
  const [ym, setYm] = useState(params.ym || ymOf(now.getFullYear(), now.getMonth() + 1));
  const query = useTransactions(accountId, ym);
  const txns = useMemo(() => query.data?.transactions ?? [], [query.data]);
  const months = query.data?.availableMonths ?? [];

  const [error, setError] = useState<string | null>(null);
  const [ledgerFor, setLedgerFor] = useState<number | null>(null);
  const [invoiceFor, setInvoiceFor] = useState<number | null>(null);

  const invoices = useInvoiceOptions();
  const invoiceTxn = txns.find((t) => t.id === invoiceFor) ?? null;
  const suggestions = useInvoiceSuggestions(
    invoiceTxn && invoiceTxn.credit > 0 ? invoiceTxn.id : null,
  );
  const ledgerTxn = txns.find((t) => t.id === ledgerFor) ?? null;

  const key = bankingKeys.transactions(accountId, ym);
  const patch = (id: number, change: Partial<BankTransaction>) =>
    client.setQueryData<AccountTransactions>(key, (old) =>
      old
        ? {
            ...old,
            transactions: old.transactions.map((t) => (t.id === id ? { ...t, ...change } : t)),
          }
        : old,
    );
  const refreshAll = () => client.invalidateQueries({ queryKey: bankingKeys.all });

  const ledger = useMutation({
    mutationFn: (v: { id: number; head: { id: number; name: string; path: string } | null }) =>
      saveLedgerHead(v.id, v.head ? v.head.id : null),
    onSuccess: (_d, v) =>
      patch(v.id, {
        ledger_head_id: v.head?.id ?? null,
        ledger_head_name: v.head?.name ?? null,
        ledger_head_path: v.head?.path ?? null,
      }),
    onError: (e) => setError(toAppError(e).message || 'Failed to save ledger head.'),
  });
  const invoice = useMutation({
    mutationFn: (v: { id: number; number: string | null }) =>
      saveTransactionInvoice(v.id, v.number),
    onSuccess: (_d, v) => patch(v.id, { invoice_number: v.number }),
    onError: (e) => setError(toAppError(e).message || 'Failed to save invoice number.'),
  });

  const totals = transactionTotals(txns);
  const monthOptions = months.includes(ym) ? months : [ym, ...months];

  const columns: Column<BankTransaction>[] = [
    {
      key: 'ref',
      title: 'Ref Code',
      width: 90,
      render: (t) => <Text style={[styles.cell, styles.mono]}>{t.ref_code || '—'}</Text>,
    },
    {
      key: 'date',
      title: 'Date',
      width: 78,
      render: (t) => <Text style={styles.cell}>{formatDisplayDate(t.transaction_date)}</Text>,
    },
    {
      key: 'part',
      title: 'Particulars',
      width: 220,
      render: (t) => <Text style={styles.cell}>{t.particulars}</Text>,
    },
    {
      key: 'debit',
      title: 'Debit',
      width: 100,
      right: true,
      render: (t) => (
        <Text style={[styles.num, t.debit > 0 ? styles.debit : styles.none]}>
          {t.debit > 0 ? formatAmount(t.debit) : '—'}
        </Text>
      ),
    },
    {
      key: 'credit',
      title: 'Credit',
      width: 100,
      right: true,
      render: (t) => (
        <Text style={[styles.num, t.credit > 0 ? styles.credit : styles.none]}>
          {t.credit > 0 ? formatAmount(t.credit) : '—'}
        </Text>
      ),
    },
    {
      key: 'bal',
      title: 'Balance',
      width: 112,
      right: true,
      render: (t) => <Text style={[styles.num, styles.strong]}>{formatAmount(t.balance)}</Text>,
    },
    {
      key: 'ledger',
      title: 'Ledger Head',
      width: 170,
      render: (t) =>
        t.ledger_head_id ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change ledger head"
            onPress={() => setLedgerFor(t.id)}
            style={styles.linkRow}
            hitSlop={6}
          >
            <Text style={[styles.cell, styles.flex]}>{t.ledger_head_name}</Text>
            <Pencil size={13} color={theme.colors.textSecondary} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add ledger head"
            onPress={() => setLedgerFor(t.id)}
            style={styles.addBtn}
          >
            <Plus size={13} color="#334155" />
            <Text style={styles.addText}>Add ledger head</Text>
          </Pressable>
        ),
    },
    {
      key: 'invoice',
      title: 'Invoice Number',
      width: 170,
      render: (t) =>
        t.invoice_number ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change invoice"
            onPress={() => setInvoiceFor(t.id)}
            style={styles.linkRow}
            hitSlop={6}
          >
            <Text style={[styles.cell, styles.flex, styles.medium]}>{t.invoice_number}</Text>
            <Pencil size={13} color={theme.colors.textSecondary} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose invoice"
            onPress={() => setInvoiceFor(t.id)}
            style={styles.addBtn}
          >
            <Text style={styles.addText}>Search invoice...</Text>
          </Pressable>
        ),
    },
    {
      key: 'remarks',
      title: 'Remarks',
      width: 200,
      render: (t) => (
        <RemarkCell
          txn={t}
          onChange={(remarks) => patch(t.id, { remarks })}
          onSaved={() => void client.invalidateQueries({ queryKey: bankingKeys.accounts })}
        />
      ),
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      {account ? (
        <View style={styles.head}>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={styles.title}>
              {account.bank_name}
            </Text>
            <Text style={account.account_type === 'CA' ? styles.badgeInfo : styles.badgeNeutral}>
              {accountTypeLabel(account.account_type)}
            </Text>
          </View>
          <Text style={styles.subtitle}>
            A/C: <Text style={styles.bold}>{account.account_number}</Text> | IFSC:{' '}
            {account.ifsc_code} | {account.branch} ({account.account_holder_name})
          </Text>
        </View>
      ) : null}

      <View style={styles.controls}>
        <SelectField
          label="Select Statement Month"
          variant="filter"
          value={ym}
          options={monthOptions.map((m) => ({
            value: m,
            label: months.includes(m) ? formatMonthDisplay(m) : `${formatMonthDisplay(m)} (0 txns)`,
          }))}
          onChange={setYm}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh"
          disabled={query.isFetching}
          onPress={() => void refreshAll()}
          hitSlop={10}
          style={styles.refresh}
        >
          <RefreshCw size={14} color={theme.colors.textPrimary} />
          <Text style={styles.addText}>Refresh</Text>
        </Pressable>
      </View>

      <View style={styles.tiles}>
        <Tile label={`Transactions (${formatMonthDisplay(ym)})`} value={String(totals.count)} />
        <Tile label="Total Debits (Outflow)" value={formatAmount(totals.debits)} color="#b91c1c" />
        <Tile label="Total Credits (Inflow)" value={formatAmount(totals.credits)} color="#15803d" />
        <Tile
          label="Latest Running Balance"
          value={formatAmount(totals.latestBalance)}
          color="#0369a1"
        />
      </View>

      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}

      <StateView
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        {txns.length === 0 ? (
          <View style={styles.empty}>
            <FileText size={36} color={theme.colors.textTertiary} strokeWidth={1.5} />
            <Text style={styles.emptyTitle}>
              No Transactions Found for {formatMonthDisplay(ym)}
            </Text>
            <Text style={styles.subtitle}>
              Upload a bank statement PDF from the Banking dashboard to import transactions for this
              account.
            </Text>
          </View>
        ) : (
          <ScrollTable
            columns={columns}
            rows={txns}
            rowKey={(t) => String(t.id)}
            rowStyle={(t) => ({
              backgroundColor: t.remarks.trim() ? theme.colors.successBg : theme.colors.dangerBg,
            })}
          />
        )}
      </StateView>

      <LedgerHeadSheet
        visible={ledgerFor !== null}
        selectedId={ledgerTxn?.ledger_head_id ?? null}
        context={
          ledgerTxn
            ? `${formatDisplayDate(ledgerTxn.transaction_date)} · ${ledgerTxn.particulars}`
            : undefined
        }
        onSelect={(head) => {
          if (ledgerFor !== null) ledger.mutate({ id: ledgerFor, head });
          setLedgerFor(null);
        }}
        onClear={() => {
          if (ledgerFor !== null) ledger.mutate({ id: ledgerFor, head: null });
          setLedgerFor(null);
        }}
        onClose={() => setLedgerFor(null)}
        onTreeChanged={() => void client.invalidateQueries({ queryKey: bankingKeys.all })}
      />

      <InvoicePickerSheet
        visible={invoiceFor !== null}
        value={invoiceTxn?.invoice_number ?? null}
        invoices={invoices.data ?? []}
        suggestions={invoiceTxn && invoiceTxn.credit > 0 ? (suggestions.data ?? null) : undefined}
        onSelect={(number) => {
          if (invoiceFor !== null) invoice.mutate({ id: invoiceFor, number });
          setInvoiceFor(null);
        }}
        onClose={() => setInvoiceFor(null)}
      />
    </ScrollView>
  );
}

/**
 * Remarks cell, as the web: an empty remark is an input that saves while typing (after 600 ms) and
 * on blur or Enter; a filled one shows the text with an edit pencil.
 */
function RemarkCell({
  txn,
  onChange,
  onSaved,
}: {
  txn: BankTransaction;
  onChange: (remarks: string) => void;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<SaveState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasRemark = txn.remarks.trim().length > 0;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (clear.current) clearTimeout(clear.current);
    },
    [],
  );

  const save = async (remarks: string) => {
    setStatus('saving');
    try {
      await saveRemarks(txn.id, remarks);
      setStatus('saved');
      onSaved();
      if (clear.current) clearTimeout(clear.current);
      clear.current = setTimeout(() => setStatus(null), 2000);
    } catch {
      setStatus('error');
    }
  };

  const change = (text: string) => {
    // Keep the input open while typing (the first character would otherwise turn the cell read-only).
    setEditing(true);
    onChange(text);
    if (timer.current) clearTimeout(timer.current);
    setStatus('saving');
    timer.current = setTimeout(() => void save(text), SAVE_DEBOUNCE_MS);
  };
  const flush = (text: string) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setEditing(false);
    void save(text);
  };

  if (hasRemark && !editing) {
    return (
      <View style={styles.linkRow}>
        <Text style={[styles.cell, styles.flex]}>{txn.remarks}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit remark"
          onPress={() => setEditing(true)}
          hitSlop={8}
        >
          <Pencil size={13} color={theme.colors.textSecondary} />
        </Pressable>
        {status === 'saved' ? (
          <View accessibilityLabel="Saved">
            <Check size={13} color="#16a34a" />
          </View>
        ) : null}
        {status === 'error' ? (
          <View accessibilityLabel="Failed to save">
            <AlertCircle size={13} color="#dc2626" />
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.remarkWrap}>
      <TextInput
        accessibilityLabel="Remark"
        value={txn.remarks}
        onChangeText={change}
        onBlur={() => flush(txn.remarks)}
        onSubmitEditing={() => flush(txn.remarks)}
        placeholder="Add remark..."
        placeholderTextColor={theme.colors.textTertiary}
        autoFocus={editing}
        style={styles.remarkInput}
      />
      <View
        style={styles.statusIcon}
        accessibilityLabel={
          status === 'saving'
            ? 'Saving'
            : status === 'saved'
              ? 'Saved'
              : status === 'error'
                ? 'Failed to save'
                : undefined
        }
      >
        {status === 'saving' ? <RefreshCw size={12} color="#64748b" /> : null}
        {status === 'saved' ? <Check size={14} color="#16a34a" /> : null}
        {status === 'error' ? <AlertCircle size={14} color="#dc2626" /> : null}
      </View>
    </View>
  );
}

function Tile({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileLabel, color ? { color } : null]}>{label}</Text>
      <Text style={[styles.tileValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  bold: { fontWeight: '700' },
  badgeInfo: {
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
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  controls: { gap: 10 },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    padding: 6,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: 2,
    padding: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
  },
  tileLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  tileValue: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  cell: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  mono: { fontFamily: 'monospace', fontWeight: '600', color: '#334155' },
  flex: { flex: 1 },
  medium: { fontWeight: '500' },
  strong: { fontWeight: '600' },
  num: { fontSize: SIZE.text, textAlign: 'right' },
  debit: { color: '#b91c1c', fontWeight: '600' },
  credit: { color: '#15803d', fontWeight: '600' },
  none: { color: '#94a3b8' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignSelf: 'flex-start',
  },
  addText: { fontSize: SIZE.textSmall, fontWeight: '500', color: '#334155' },
  remarkWrap: { justifyContent: 'center' },
  remarkInput: {
    height: 32,
    paddingLeft: 8,
    paddingRight: 28,
    fontSize: SIZE.text,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    color: theme.colors.textPrimary,
  },
  statusIcon: { position: 'absolute', right: 8 },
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
