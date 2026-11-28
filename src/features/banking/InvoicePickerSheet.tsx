import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { InvoiceOption } from '@/api/banking';
import { SearchBox, SIZE } from '@/design/compact';
import { Sheet, Text } from '@/design/components';
import { theme } from '@/design/theme';

import { formatInvoiceDate } from './logic';

/** The web keeps at most this many invoices in the unranked list. */
const MAX_LIST = 50;

/**
 * Filters the invoice list by the search text (number, client or loan account). Suggestions keep
 * their server ranking and are never cut off; the plain list shows the first 50.
 */
export function filterInvoices(
  source: InvoiceOption[],
  query: string,
  suggesting: boolean,
): InvoiceOption[] {
  const q = query.trim().toLowerCase();
  const list = q
    ? source.filter(
        (i) =>
          i.invoice_number.toLowerCase().includes(q) ||
          i.client_company_snapshot.toLowerCase().includes(q) ||
          i.loan_account_no.toLowerCase().includes(q),
      )
    : source;
  return suggesting ? list : list.slice(0, MAX_LIST);
}

/**
 * The web's searchable invoice dropdown for a bank transaction, as a bottom sheet. A credit
 * transaction shows the server's ranked suggestions; a debit shows every invoice.
 */
export function InvoicePickerSheet({
  visible,
  value,
  invoices,
  suggestions,
  onSelect,
  onClose,
}: {
  visible: boolean;
  /** The invoice currently linked, if any. */
  value: string | null;
  invoices: InvoiceOption[];
  /** Ranked suggestions for a credit (null while loading); undefined for a debit. */
  suggestions: InvoiceOption[] | null | undefined;
  onSelect: (invoiceNumber: string | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const suggesting = suggestions !== undefined;
  const results = useMemo(
    () => filterInvoices(suggesting ? (suggestions ?? []) : invoices, query, suggesting),
    [invoices, suggestions, suggesting, query],
  );
  const choose = (n: string | null) => {
    setQuery('');
    onSelect(n);
  };

  return (
    <Sheet visible={visible} title="Invoice Number" onClose={onClose}>
      <SearchBox
        value={query}
        onChangeText={setQuery}
        placeholder="Search invoice..."
        label="Search invoice"
      />
      <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove linked invoice"
            onPress={() => choose(null)}
            style={styles.clear}
          >
            <Text style={styles.clearText}>Remove linked invoice ({value})</Text>
          </Pressable>
        ) : null}
        {suggesting ? <Text style={styles.caption}>Suggested invoices</Text> : null}
        {results.length === 0 ? (
          <Text style={styles.empty}>
            {suggesting && suggestions === null
              ? 'Loading suggestions…'
              : suggesting
                ? query.trim()
                  ? 'No matching suggestions'
                  : 'No suggestions for this transaction'
                : 'No invoices found'}
          </Text>
        ) : (
          results.map((i) => (
            <Pressable
              key={i.invoice_number}
              accessibilityRole="button"
              accessibilityLabel={`Link invoice ${i.invoice_number}`}
              onPress={() => choose(i.invoice_number)}
              style={styles.option}
            >
              <View style={styles.main}>
                <Text style={styles.number}>{i.invoice_number}</Text>
                <Text style={styles.amount}>
                  {i.total_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </Text>
              </View>
              <Text style={styles.sub}>
                {i.client_company_snapshot} · {formatInvoiceDate(i.invoice_date)}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 320 },
  clear: { padding: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  clearText: { fontSize: SIZE.text, color: '#b91c1c', fontWeight: '600' },
  caption: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: SIZE.textSmall,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  empty: { padding: 12, fontSize: SIZE.text, color: theme.colors.textSecondary },
  option: {
    gap: 2,
    padding: 10,
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  main: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  number: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  amount: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  sub: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
});
