import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listAccounts, type AccountRecord } from '@/api/accounts';
import { useQueryClient } from '@tanstack/react-query';

import { AlertBar, ScrollTable, SearchBox, SelectField, SIZE, type Column } from '@/design/compact';
import { Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { useMasterData } from '@/features/fileLoggedIn/hooks';
import { formatDate } from '@/lib/format';

import { RemarksModal } from '@/features/remarks/RemarksModal';

import { accountKeys, useAccounts } from './hooks';
import {
  filterAccounts,
  isRegisteredGstin,
  recordStatus,
  yearMonthLabel,
  type RecordStatus,
} from './receivables';

/** Status colours (tint, left bar, badge), from the web Accounts screen. */
const STATUS_STYLE: Record<
  RecordStatus,
  { tint: string; bar: string; badgeBg: string; badgeText: string; badgeBorder: string }
> = {
  Pending: {
    tint: '#fef2f2',
    bar: '#ef4444',
    badgeBg: '#fee2e2',
    badgeText: '#991b1b',
    badgeBorder: '#fca5a5',
  },
  Partial: {
    tint: '#fffbeb',
    bar: '#f59e0b',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    badgeBorder: '#fde68a',
  },
  Complete: {
    tint: '#f0fdf4',
    bar: '#22c55e',
    badgeBg: '#dcfce7',
    badgeText: '#166534',
    badgeBorder: '#86efac',
  },
};

const whole = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

/** Dashboard > Accounts: the invoice ledger with Pending / Partial / Complete status. */
export function AccountsScreen() {
  const insets = useSafeAreaInsets();
  const accounts = useAccounts();
  const master = useMasterData();
  const [search, setSearch] = useState('');
  const [firmId, setFirmId] = useState('All');
  const client = useQueryClient();
  const [open, setOpen] = useState<AccountRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null,
  );

  // Entries save as they are made; this refreshes the row status (the web's Save / Close).
  const refresh = async (close: boolean) => {
    setSaving(true);
    setNotice(null);
    try {
      await client.fetchQuery({
        queryKey: accountKeys.list,
        queryFn: () => listAccounts(),
        staleTime: 0,
      });
      setNotice({ tone: 'success', message: 'Ledger details saved.' });
      if (close) setOpen(null);
    } catch {
      setNotice({ tone: 'danger', message: 'Failed to refresh accounts ledger' });
    } finally {
      setSaving(false);
    }
  };

  const rows = useMemo(
    () => filterAccounts(accounts.data ?? [], search, firmId),
    [accounts.data, search, firmId],
  );
  const firmOptions = useMemo(
    () => [
      { value: 'All', label: 'All Firms' },
      ...(master.data?.firms ?? []).map((f) => ({ value: String(f.id), label: f.firm_name })),
    ],
    [master.data],
  );

  const columns: Column<AccountRecord>[] = [
    {
      key: 'firm',
      title: 'Firm',
      width: 120,
      render: (a) => <Text style={styles.primary}>{a.firm_name || '—'}</Text>,
    },
    {
      key: 'month',
      title: 'Year & Month',
      width: 125,
      render: (a) => <Text style={styles.primary}>{yearMonthLabel(a)}</Text>,
    },
    {
      key: 'client',
      title: 'Client / Company & GSTN',
      width: 210,
      render: (a) => (
        <View style={styles.block}>
          <Text style={styles.primary}>{a.company_name || a.trade_legal_name || '—'}</Text>
          {a.client_name ? <Text style={styles.secondary}>Client: {a.client_name}</Text> : null}
          <Text style={styles.meta}>
            GSTN: {isRegisteredGstin(a.gst_no) ? a.gst_no : 'Unregistered'}
          </Text>
        </View>
      ),
    },
    {
      key: 'amount',
      title: 'Invoice Amount',
      width: 150,
      render: (a) => {
        const status = recordStatus(a);
        const c = STATUS_STYLE[status];
        return (
          <View style={styles.amountRow}>
            <Text style={styles.primary}>{whole(a.invoice_total_amount)}</Text>
            <View
              style={[styles.badge, { backgroundColor: c.badgeBg, borderColor: c.badgeBorder }]}
            >
              <Text style={[styles.badgeText, { color: c.badgeText }]}>{status}</Text>
            </View>
          </View>
        );
      },
    },
    {
      key: 'date',
      title: 'Invoice Date',
      width: 110,
      render: (a) => <Text style={styles.primary}>{formatDate(a.invoice_date) || '—'}</Text>,
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <SearchBox
        label="Search accounts"
        placeholder="Search firm, client, GSTIN, year/month..."
        value={search}
        onChangeText={setSearch}
      />
      <SelectField
        variant="filter"
        label="Firm"
        value={firmId}
        options={firmOptions}
        onChange={setFirmId}
      />
      {notice ? (
        <AlertBar tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      <StateView
        isLoading={accounts.isPending}
        error={accounts.error}
        onRetry={() => accounts.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle={
          search ? 'No ledger entries match your search query' : 'No invoice ledger entries found'
        }
        emptyMessage={
          search
            ? 'Try clearing or modifying your search filter.'
            : 'Generate an invoice in Invoices to initialize an accounts ledger row.'
        }
      >
        <ScrollTable
          columns={columns}
          rows={rows}
          rowKey={(a) => a.invoice_id}
          onRowPress={(a) => setOpen(a)}
          rowAccessibilityLabel={(a) => `Open ledger details ${a.invoice_number}`}
          rowStyle={(a) => {
            const c = STATUS_STYLE[recordStatus(a)];
            return { backgroundColor: c.tint, borderLeftWidth: 4, borderLeftColor: c.bar };
          }}
        />
      </StateView>
      <RemarksModal
        invoiceId={open ? open.invoice_id : null}
        title={open ? `${open.invoice_number} · ${open.company_name || open.trade_legal_name}` : ''}
        saving={saving}
        onSave={() => void refresh(false)}
        onClose={() => void refresh(true)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap },
  block: { gap: 1 },
  primary: { fontSize: SIZE.title, fontWeight: '600', color: theme.colors.textPrimary },
  secondary: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  meta: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  badge: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
});
