import { AlertCircle, Check, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import {
  createCredit,
  deleteCredit,
  getRemarks,
  listReceivingAccounts,
  updateCredit,
  type Credit,
  type ReceivingAccount,
  type RemarksInvoice,
} from '@/api/remarks';
import { toAppError } from '@/api/errors';
import { AlertBar, DateField, SelectField, SIZE, TextField } from '@/design/compact';
import { Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { getConfig } from '@/lib/config';
import { todayIso } from '@/lib/dateInput';
import { formatDate } from '@/lib/format';

import {
  STATUS_TEXT,
  bankLabel,
  billingOf,
  creditBody,
  emptyRow,
  inr,
  receivedOf,
  refTitle,
  rowOfCredit,
  type CreditRow,
} from './logic';
import { SubCommission } from './SubCommission';

/** What the invoice list already knows, so the header needs no extra request (View Invoices). */
export type RemarksListRow = {
  invoice_number: string;
  invoice_date: string;
  firm_name_snapshot: string;
  client_company_snapshot: string;
};

const CHIP: Record<'red' | 'yellow' | 'green', { bg: string; border: string; text: string }> = {
  red: { bg: '#fef2f2', border: '#fca5a5', text: '#991b1b' },
  yellow: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
  green: { bg: '#f0fdf4', border: '#86efac', text: '#166534' },
};

/**
 * The web's invoice "Remarks" page: billing info with status chips, the amount credited (receipts
 * saved as they are entered) and the sub-commission. Used by View Invoices and the Accounts rows.
 */
export function InvoiceRemarks({
  invoiceId,
  hideHeader,
  listRow,
}: {
  invoiceId: string;
  hideHeader?: boolean;
  listRow?: RemarksListRow;
}) {
  const remarks = useQuery({
    queryKey: ['remarks', invoiceId],
    queryFn: () => getRemarks(invoiceId),
    gcTime: 0,
  });
  const banksQuery = useQuery({
    queryKey: ['receiving-accounts'],
    queryFn: () => listReceivingAccounts(),
  });

  return (
    <StateView
      isLoading={remarks.isPending}
      error={remarks.error}
      onRetry={() => void remarks.refetch()}
    >
      {remarks.data ? (
        <RemarksBody
          key={invoiceId}
          invoiceId={invoiceId}
          hideHeader={hideHeader}
          listRow={listRow}
          invoice={remarks.data.invoice}
          credits={remarks.data.credits}
          banks={banksQuery.data ?? []}
        />
      ) : null}
    </StateView>
  );
}

function RemarksBody({
  invoiceId,
  hideHeader,
  listRow,
  invoice,
  credits,
  banks,
}: {
  invoiceId: string;
  hideHeader: boolean | undefined;
  listRow: RemarksListRow | undefined;
  invoice: RemarksInvoice;
  credits: Credit[];
  banks: ReceivingAccount[];
}) {
  // The saved credits, or one empty draft row when there are none.
  const keySeq = useRef(1);
  const newRow = () => emptyRow(`n${keySeq.current++}`, todayIso());
  const [rows, setRows] = useState<CreditRow[]>(() =>
    credits.length ? credits.map(rowOfCredit) : [emptyRow('n0', todayIso())],
  );
  const rowsRef = useRef<CreditRow[]>(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<Set<string>>(new Set());
  const again = useRef<Set<string>>(new Set());

  const patchRow = (key: string, patch: Partial<CreditRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  /** Saves a row. A second save while one is running waits and re-saves the latest values. */
  const saveRow = async (row: CreditRow) => {
    const body = creditBody(row);
    if (!body) return;
    if (inflight.current.has(row.key)) {
      again.current.add(row.key);
      return;
    }
    inflight.current.add(row.key);
    patchRow(row.key, { state: 'saving', refError: null });
    try {
      const credit = row.id
        ? await updateCredit(row.id, body)
        : await createCredit(invoiceId, body);
      patchRow(row.key, {
        id: credit.id,
        state: 'saved',
        ref_code: credit.ref_code || '',
        match: credit.match ?? null,
        warning: credit.warning ?? null,
      });
      setError(null);
    } catch (e) {
      const message = toAppError(e).message || 'Failed to save credit.';
      patchRow(row.key, { state: 'error', refError: row.ref_code.trim() ? message : null });
      setError(message);
    } finally {
      inflight.current.delete(row.key);
      if (again.current.delete(row.key)) {
        const latest = rowsRef.current.find((r) => r.key === row.key);
        if (latest) void saveRow(latest);
      }
    }
  };

  const removeRow = async (row: CreditRow) => {
    try {
      if (row.id) await deleteCredit(row.id);
      setRows((prev) => {
        const next = prev.filter((r) => r.key !== row.key);
        return next.length ? next : [newRow()];
      });
    } catch (e) {
      setError(toAppError(e).message || 'Failed to delete credit.');
    }
  };

  const received = receivedOf(rows);
  const b = billingOf(invoice, received);

  return (
    <View style={styles.sheet}>
      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}

      {!hideHeader && listRow ? <FirmLogo invoiceId={invoiceId} /> : null}
      {!hideHeader ? (
        listRow ? (
          <View style={styles.card}>
            <Line label="Invoice No" value={listRow.invoice_number} bold />
            <Line label="Date" value={formatDate(listRow.invoice_date)} />
            <Line label="Firm" value={listRow.firm_name_snapshot} />
            <Line label="Buyer" value={listRow.client_company_snapshot} />
          </View>
        ) : (
          <View style={styles.card}>
            <Line label="Invoice No" value={invoice.invoice_number} />
            <Line label="Invoice Date" value={formatDate(invoice.invoice_date)} />
            <Line label="Billed To" value={invoice.client_company_snapshot} />
          </View>
        )
      ) : null}

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>
          Billing Info
        </Text>
        <View style={styles.totals}>
          <Total label="TV" value={inr(b.rc.totalValue)} />
          <Total label="GST" value={inr(b.rc.gst)} />
          <Total label="Bill Total" value={inr(b.rc.billTotal)} strong />
        </View>
        <View style={styles.chips}>
          <Chip status={b.rc.valueStatus} label="TV" amount={inr(b.rc.netValue)} />
          {b.isIgst ? (
            <Chip status={b.chips.igst.status} label="IGST" amount={inr(invoice.igst_amount)} />
          ) : (
            <Chip status={b.chips.sgst.status} label="SGST" amount={inr(invoice.sgst_amount)} />
          )}
          <View style={styles.chipSlot} />
          <Chip status="red" label="TDS" amount={inr(b.rc.tds)} />
          {b.isIgst ? (
            <View style={styles.chipSlot} />
          ) : (
            <Chip status={b.chips.cgst.status} label="CGST" amount={inr(invoice.cgst_amount)} />
          )}
          <View style={styles.chipSlot} />
        </View>
        {b.rc.excess > 0 ? (
          <Text style={styles.warn}>Received exceeds the receivable by {inr(b.rc.excess)}.</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>
          Amount Credited
        </Text>
        {rows.map((r, i) => (
          <View key={r.key} style={styles.credit}>
            <View style={styles.pair}>
              <View style={styles.half}>
                <TextField
                  label="Amount"
                  keyboardType="decimal-pad"
                  value={r.amount}
                  onChangeText={(v) => patchRow(r.key, { amount: v, state: undefined })}
                  onBlur={() => void saveRow(r)}
                />
              </View>
              <View style={styles.half}>
                <DateField
                  label="Date"
                  value={r.credit_date}
                  onChange={(iso) => {
                    if (iso && iso !== r.credit_date) {
                      patchRow(r.key, { credit_date: iso });
                      void saveRow({ ...r, credit_date: iso });
                    }
                  }}
                />
              </View>
            </View>
            <SelectField
              label="Bank"
              value={r.bank_account_id}
              options={[
                { value: '', label: 'Bank' },
                ...banks.map((bk) => ({ value: String(bk.id), label: bankLabel(bk) })),
              ]}
              onChange={(v) => {
                patchRow(r.key, { bank_account_id: v });
                void saveRow({ ...r, bank_account_id: v });
              }}
            />
            <View style={styles.pair}>
              <View style={styles.refField}>
                <TextField
                  label="Ref Code"
                  value={r.ref_code}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  onChangeText={(v) =>
                    patchRow(r.key, {
                      ref_code: v.toUpperCase(),
                      state: undefined,
                      refError: null,
                      match: null,
                      warning: null,
                    })
                  }
                  onBlur={() => void saveRow(r)}
                />
              </View>
              <View style={styles.actions}>
                {r.state === 'saved' ? (
                  <View accessibilityLabel={`Credit ${i + 1} saved`}>
                    <Check size={16} color="#16a34a" />
                  </View>
                ) : null}
                {r.state === 'error' ? (
                  <View accessibilityLabel={`Credit ${i + 1} failed to save`}>
                    <AlertCircle size={16} color="#dc2626" />
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove credit"
                  onPress={() => void removeRow(r)}
                  hitSlop={10}
                  style={styles.iconBtn}
                >
                  <Trash2 size={14} color="#b91c1c" />
                </Pressable>
              </View>
            </View>
            <Text
              style={[
                styles.refHint,
                r.refError
                  ? styles.refError
                  : r.match
                    ? r.warning
                      ? styles.refWarn
                      : styles.refOk
                    : null,
              ]}
            >
              {r.refError || refTitle(r)}
            </Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalAmount}>{inr(received)}</Text>
          <Text style={styles.muted}>Total received</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add credit"
          onPress={() => setRows((prev) => [...prev, newRow()])}
          style={styles.add}
        >
          <Plus size={13} color="#334155" />
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>

      <SubCommission
        invoiceId={invoice.id}
        totalValue={invoice.amount}
        tdsRate={invoice.tds_rate}
        banks={banks}
      />
    </View>
  );
}

/** The firm logo, where the printed invoice carries it; hidden when the server has none. */
function FirmLogo({ invoiceId }: { invoiceId: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <View style={styles.logoWrap}>
      <Image
        accessibilityLabel="Firm logo"
        source={{ uri: `${getConfig().apiUrl}/api/invoices/${invoiceId}/logo` }}
        resizeMode="contain"
        style={styles.logo}
        onError={() => setFailed(true)}
      />
    </View>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.total}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.totalValue, strong && styles.bold]}>{value}</Text>
    </View>
  );
}

function Chip({
  status,
  label,
  amount,
}: {
  status: 'red' | 'yellow' | 'green';
  label: string;
  amount: string;
}) {
  const c = CHIP[status];
  return (
    <View
      accessibilityLabel={`${label} ${STATUS_TEXT[status]} ${amount}`}
      style={[styles.chip, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      <Text style={[styles.chipStatus, { color: c.text }]}>{STATUS_TEXT[status]}</Text>
      <Text style={[styles.chipAmt, { color: c.text }]}>
        {label} <Text style={styles.bold}>{amount}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: SIZE.gap },
  card: {
    gap: 8,
    padding: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
  line: { flexDirection: 'row', gap: 8 },
  lineLabel: { width: 90, fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  lineValue: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  bold: { fontWeight: '700' },
  totals: { flexDirection: 'row', gap: 8 },
  total: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
    padding: 8,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 6,
  },
  totalValue: { fontSize: 15, color: theme.colors.textPrimary },
  muted: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipSlot: { width: '31%', minHeight: 1 },
  chip: { width: '31%', gap: 2, padding: 8, borderRadius: 8, borderWidth: 1 },
  chipStatus: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  chipAmt: { fontSize: SIZE.text },
  warn: { fontSize: SIZE.textSmall, color: '#92400e' },
  credit: {
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pair: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  half: { flex: 1 },
  refField: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: SIZE.field },
  iconBtn: { padding: 6 },
  refHint: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  refOk: { color: '#15803d' },
  refWarn: { color: '#b45309' },
  refError: { color: '#b91c1c' },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  totalAmount: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
  },
  addText: { fontSize: SIZE.textSmall, fontWeight: '500', color: '#334155' },
  logoWrap: { alignItems: 'flex-end' },
  logo: { width: 120, height: 48 },
});
