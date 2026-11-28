import { RefreshCw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Invoice } from '@/api/invoices';
import { invoicePdfPath } from '@/api/invoices';
import {
  AlertBar,
  DateField,
  Pagination,
  ScrollTable,
  SearchBox,
  SelectField,
  SIZE,
  type Column,
} from '@/design/compact';
import { Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { formatDate } from '@/lib/format';
import { downloadAndSharePdf } from '@/lib/pdf';

import { useInvoices } from './hooks';
import { InvoiceViewer, type ViewerPage } from './InvoiceViewer';
import { whole } from './invoiceForm';
import {
  INVOICES_PAGE_SIZE,
  NO_FILTERS,
  countText,
  filterInvoices,
  firmOptions,
  hasFilters,
  invoiceGst,
  pageCount,
  pageOf,
  type InvoiceFilters,
} from './viewFilters';

/** Invoices > View Invoices: filters, count, and the paged invoice table; a row opens its PDF. */
export function ViewInvoices() {
  const insets = useSafeAreaInsets();
  const invoices = useInvoices();
  const [filters, setFilters] = useState<InvoiceFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ invoice: Invoice; page: ViewerPage } | null>(null);

  const all = useMemo(() => invoices.data ?? [], [invoices.data]);
  const filtered = useMemo(() => filterInvoices(all, filters), [all, filters]);
  const firms = useMemo(
    () => [
      { value: '', label: 'All firms' },
      ...firmOptions(all).map((f) => ({ value: String(f.id), label: f.name })),
    ],
    [all],
  );
  const filtering = hasFilters(filters);
  const update = (patch: Partial<InvoiceFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const openPdf = async (inv: Invoice) => {
    setMessage(null);
    setOpening(inv.id);
    const result = await downloadAndSharePdf(invoicePdfPath(inv.id), inv.invoice_number);
    setOpening(null);
    if (!result.ok) setMessage(result.message);
  };

  const columns: Column<Invoice>[] = [
    {
      key: 'no',
      title: 'Invoice No.',
      width: 150,
      render: (i) => <Text style={styles.strong}>{i.invoice_number}</Text>,
    },
    {
      key: 'date',
      title: 'Date',
      width: 105,
      render: (i) => <Text style={styles.text}>{formatDate(i.invoice_date)}</Text>,
    },
    {
      key: 'firm',
      title: 'Firm',
      width: 130,
      render: (i) => <Text style={styles.text}>{i.firm_name_snapshot}</Text>,
    },
    {
      key: 'buyer',
      title: 'Buyer',
      width: 190,
      render: (i) => (
        <View>
          <Text style={styles.text}>{i.client_company_snapshot}</Text>
          {i.client_name_snapshot ? <Text style={styles.sub}>{i.client_name_snapshot}</Text> : null}
        </View>
      ),
    },
    {
      key: 'taxable',
      title: 'Taxable Value',
      width: 110,
      right: true,
      render: (i) => <Text style={styles.text}>{whole(i.amount)}</Text>,
    },
    {
      key: 'gst',
      title: 'GST',
      width: 90,
      right: true,
      render: (i) => <Text style={styles.text}>{whole(invoiceGst(i))}</Text>,
    },
    {
      key: 'total',
      title: 'Total',
      width: 100,
      right: true,
      render: (i) => <Text style={styles.strong}>{whole(i.total_amount)}</Text>,
    },
    {
      key: 'remarks',
      title: 'Remarks',
      width: 90,
      render: (i) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remarks for ${i.invoice_number}`}
          onPress={() => setViewing({ invoice: i, page: 'remarks' })}
          hitSlop={8}
          style={styles.remarksBtn}
        >
          <Text style={styles.link}>Remarks</Text>
        </Pressable>
      ),
    },
  ];

  if (viewing) {
    return (
      <InvoiceViewer
        invoice={viewing.invoice}
        initialPage={viewing.page}
        onBack={() => setViewing(null)}
      />
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.filters}>
        <SelectField
          label="Firm"
          value={filters.firmId}
          options={firms}
          onChange={(v) => update({ firmId: v })}
        />
        <View style={styles.pair}>
          <View style={styles.half}>
            <DateField
              label="Date from"
              value={filters.dateFrom}
              onChange={(v) => update({ dateFrom: v })}
            />
          </View>
          <View style={styles.half}>
            <DateField
              label="Date to"
              value={filters.dateTo}
              onChange={(v) => update({ dateTo: v })}
            />
          </View>
        </View>
        <SearchBox
          label="Buyer"
          placeholder="Search buyer company or contact..."
          value={filters.buyer}
          onChangeText={(v) => update({ buyer: v })}
        />
        <View style={styles.actions}>
          {filtering ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear filters"
              onPress={() => {
                setFilters(NO_FILTERS);
                setPage(1);
              }}
              hitSlop={10}
            >
              <Text style={styles.link}>Clear</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh"
            onPress={() => invoices.refetch()}
            hitSlop={12}
          >
            <RefreshCw size={SIZE.icon} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {message ? (
        <AlertBar tone="danger" message={message} onDismiss={() => setMessage(null)} />
      ) : null}

      <StateView
        isLoading={invoices.isPending}
        error={invoices.error}
        onRetry={() => invoices.refetch()}
        isEmpty={filtered.length === 0}
        emptyTitle={
          filtering ? 'No invoices match these filters.' : 'No invoices have been generated yet.'
        }
      >
        <Text style={styles.count}>{countText(filtered.length, all.length, filtering)}</Text>
        <ScrollTable
          columns={columns}
          rows={pageOf(filtered, page)}
          rowKey={(i) => i.id}
          rowAccessibilityLabel={(i) => `Open invoice ${i.invoice_number}`}
          onRowPress={(i) => {
            if (opening === null) void openPdf(i);
          }}
        />
        <Pagination
          page={page}
          totalPages={pageCount(filtered.length)}
          totalItems={filtered.length}
          pageSize={INVOICES_PAGE_SIZE}
          onPageChange={setPage}
        />
      </StateView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap },
  filters: { gap: 12 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 18 },
  link: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  count: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  text: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  strong: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  sub: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  remarksBtn: { minHeight: 32, justifyContent: 'center' },
});
