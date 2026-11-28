import { ArrowLeft, FileText } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Invoice } from '@/api/invoices';
import { invoicePdfPath } from '@/api/invoices';
import { AlertBar, Segments, SIZE } from '@/design/compact';
import { Button, Text } from '@/design/components';
import { theme } from '@/design/theme';
import { formatDate } from '@/lib/format';
import { downloadAndSharePdf } from '@/lib/pdf';
import { InvoiceRemarks } from '@/features/remarks/InvoiceRemarks';

export type ViewerPage = 'invoice' | 'remarks';

/**
 * The web's invoice viewer: "1 Invoice" (the printable PDF) and "2 Remarks" (receipts and
 * sub-commission). The PDF opens through the share sheet; Remarks is shown in the app.
 */
export function InvoiceViewer({
  invoice,
  initialPage,
  onBack,
}: {
  invoice: Invoice;
  initialPage: ViewerPage;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState<ViewerPage>(initialPage);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const openPdf = async () => {
    setMessage(null);
    setOpening(true);
    const result = await downloadAndSharePdf(invoicePdfPath(invoice.id), invoice.invoice_number);
    setOpening(false);
    if (!result.ok) setMessage(result.message);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="All invoices"
          onPress={onBack}
          hitSlop={8}
          style={styles.back}
        >
          <ArrowLeft size={15} color={theme.colors.textPrimary} />
          <Text style={styles.backText}>All invoices</Text>
        </Pressable>
        <Text style={styles.current}>
          <Text style={styles.bold}>{invoice.invoice_number}</Text> ·{' '}
          {invoice.client_company_snapshot} · {formatDate(invoice.invoice_date)}
        </Text>
      </View>

      <Segments
        tabs={[
          { key: 'invoice', label: '1 Invoice' },
          { key: 'remarks', label: '2 Remarks' },
        ]}
        active={page}
        onChange={setPage}
      />

      {page === 'invoice' ? (
        <View style={styles.pdf}>
          <FileText size={32} color={theme.colors.textTertiary} strokeWidth={1.4} />
          <Text style={styles.pdfText}>
            The printable invoice opens as a PDF you can view or share.
          </Text>
          {message ? (
            <AlertBar tone="danger" message={message} onDismiss={() => setMessage(null)} />
          ) : null}
          <Button
            title={opening ? 'Opening…' : 'Open invoice PDF'}
            loading={opening}
            disabled={opening}
            onPress={() => void openPdf()}
          />
        </View>
      ) : (
        <InvoiceRemarks invoiceId={invoice.id} listRow={invoice} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap },
  toolbar: { gap: 6 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', padding: 4 },
  backText: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  current: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  bold: { fontWeight: '700', color: theme.colors.textPrimary },
  pdf: {
    alignItems: 'center',
    gap: 10,
    padding: 20,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  pdfText: { fontSize: SIZE.text, color: theme.colors.textSecondary, textAlign: 'center' },
});
