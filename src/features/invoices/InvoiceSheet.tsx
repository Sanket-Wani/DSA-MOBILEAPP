import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { SIZE, fieldPalette } from '@/design/compact';
import { Text } from '@/design/components';
import { theme } from '@/design/theme';

/**
 * Building blocks of the official tax-invoice template (the web `CreateInvoices.tsx` sheet),
 * laid out like the web: a header, TAX INVOICE, two side-by-side blocks, the PARTICULARS | SAC |
 * AMOUNT table with the totals under it, the bank box beside the signatory, and the footer.
 * Presentation only; the screen supplies the fields and values.
 */

export const INK = '#111827';
export const GREY = '#F2F2F2';

/** Widths of the table's SAC and AMOUNT columns; the totals' values sit in the AMOUNT column. */
export const SAC_COL = 78;
export const AMOUNT_COL = 108;

export function SheetPaper({ children }: { children: ReactNode }) {
  return <View style={styles.sheet}>{children}</View>;
}

export function SheetHeader({
  viewOnly,
  children,
}: {
  viewOnly?: string | null;
  children: ReactNode;
}) {
  return (
    <View style={styles.headerRow}>
      <View style={styles.badges}>
        <Text style={styles.badge}>OFFICIAL BUILT-IN FORMAT</Text>
        {viewOnly ? <Text style={styles.viewOnly}>{viewOnly}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function SheetTitle() {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      TAX INVOICE
    </Text>
  );
}

/** Two blocks side by side, as in the web (Invoice No./Date | File Ref/RCM, Supplier | Buyer). */
export function TwoCols({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <View style={styles.cols}>
      <View style={styles.col}>{left}</View>
      <View style={styles.col}>{right}</View>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{children}</Text>
    </View>
  );
}

export const Rule = () => <View style={styles.rule} />;

/** The PARTICULARS | SAC | AMOUNT table. */
export function ParticularsTable({
  particulars,
  sac,
  amount,
  totals,
}: {
  particulars: ReactNode;
  sac: ReactNode;
  amount: ReactNode;
  totals: ReactNode;
}) {
  return (
    <View style={styles.table}>
      <View style={styles.tableHead}>
        <View style={[styles.cell, styles.flex]}>
          <Text style={styles.headText}>PARTICULARS</Text>
        </View>
        <View style={[styles.cell, styles.vRule, { width: SAC_COL }]}>
          <Text style={[styles.headText, styles.center]}>SAC</Text>
        </View>
        <View style={[styles.cell, styles.vRule, { width: AMOUNT_COL }]}>
          <Text style={[styles.headText, styles.right]}>AMOUNT</Text>
        </View>
      </View>
      <View style={styles.tableBody}>
        <View style={[styles.cellPad, styles.flex]}>{particulars}</View>
        <View style={[styles.cellPad, styles.vRule, { width: SAC_COL }]}>{sac}</View>
        <View style={[styles.cellPad, styles.vRule, { width: AMOUNT_COL }]}>{amount}</View>
      </View>
      <View style={styles.totals}>{totals}</View>
    </View>
  );
}

/** One totals row: the label right-aligned, a rule, then the value in the AMOUNT column. */
export function TotalRow({
  label,
  value,
  grand,
}: {
  label: string;
  value: string;
  grand?: boolean;
}) {
  return (
    <View style={[styles.totalRow, grand && styles.grandRow]}>
      <Text style={[styles.totalLabel, grand && styles.grandText]}>{label}</Text>
      <View style={[styles.totalValueCell, { width: AMOUNT_COL }]}>
        <Text style={[styles.totalValue, grand && styles.grandText]}>{value}</Text>
      </View>
    </View>
  );
}

/** A row of the loan-particulars table inside PARTICULARS: grey label cell over the value cell. */
export function CaseRow({
  label,
  children,
  last,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <View style={!last && styles.caseRule}>
      <View style={styles.caseLabel}>
        <Text style={styles.caseLabelText}>{label}</Text>
      </View>
      <View style={styles.caseValue}>{children}</View>
    </View>
  );
}

export const CaseTable = ({ children }: { children: ReactNode }) => (
  <View style={styles.caseTable}>{children}</View>
);

export function BankBox({
  title,
  lines,
}: {
  title: string;
  lines: { label: string; value: string; mono?: boolean }[];
}) {
  return (
    <View style={styles.bank}>
      <Text style={styles.bankTitle}>{title}</Text>
      {lines.map((l) => (
        <View key={l.label} style={styles.bankLine}>
          <Text style={styles.bankLabel}>{l.label}</Text>
          <Text style={[styles.bankValue, l.mono && styles.mono]}>{l.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function Signatory({ firmName }: { firmName: string }) {
  return (
    <View style={styles.signatory}>
      <Text style={styles.bold}>For {firmName}</Text>
      <View style={styles.signLine}>
        <Text style={styles.small}>Authorized Signatory</Text>
      </View>
    </View>
  );
}

export function SheetFooter({ firmName }: { firmName: string }) {
  return (
    <Text style={styles.footer}>
      This is a computer-generated tax invoice verified by {firmName}.
    </Text>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badges: { flex: 1, gap: 4 },
  badge: {
    alignSelf: 'flex-start',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#475569',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 4,
  },
  viewOnly: { fontSize: 10, fontWeight: '700', color: '#92400e' },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
    color: INK,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 8,
  },
  cols: { flexDirection: 'row', gap: 12 },
  col: { flex: 1, minWidth: 0, gap: 12 },
  sectionTitle: { borderBottomWidth: 1, borderBottomColor: INK, paddingBottom: 3 },
  sectionText: { fontSize: SIZE.title, fontWeight: '700', color: INK },
  rule: { borderBottomWidth: 1, borderBottomColor: INK },
  table: { borderWidth: 1, borderColor: INK },
  tableHead: {
    flexDirection: 'row',
    backgroundColor: GREY,
    borderBottomWidth: 1,
    borderBottomColor: INK,
  },
  tableBody: { flexDirection: 'row' },
  cell: { paddingHorizontal: 8, paddingVertical: 9, justifyContent: 'center' },
  cellPad: { padding: 6, gap: 8 },
  vRule: { borderLeftWidth: 1, borderLeftColor: INK },
  flex: { flex: 1, minWidth: 0 },
  headText: { fontSize: SIZE.textSmall, fontWeight: '800', color: INK, letterSpacing: 0.3 },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  totals: { borderTopWidth: 1, borderTopColor: INK },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: 1,
    borderBottomColor: INK,
  },
  totalLabel: {
    flex: 1,
    textAlign: 'right',
    paddingRight: 12,
    paddingVertical: 8,
    fontSize: SIZE.text,
    color: INK,
  },
  totalValueCell: {
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderLeftWidth: 1,
    borderLeftColor: INK,
  },
  totalValue: { fontSize: SIZE.text, fontWeight: '600', color: INK, textAlign: 'right' },
  grandRow: { backgroundColor: GREY, borderBottomWidth: 0 },
  grandText: { fontWeight: '800', fontSize: 14 },
  caseTable: { borderWidth: 1, borderColor: INK },
  caseRule: { borderBottomWidth: 1, borderBottomColor: INK },
  caseLabel: { backgroundColor: GREY, paddingHorizontal: 6, paddingVertical: 5 },
  caseLabelText: { fontSize: SIZE.textSmall, fontWeight: '700', color: INK },
  caseValue: { padding: 4 },
  bank: {
    flex: 1.6,
    backgroundColor: fieldPalette.formBg,
    borderWidth: 1,
    borderColor: fieldPalette.fieldBorder,
    borderRadius: 6,
    padding: 10,
    gap: 6,
  },
  bankTitle: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, color: '#475569' },
  bankLine: { gap: 1 },
  bankLabel: { fontSize: 10, fontWeight: '600', color: '#64748b' },
  bankValue: { fontSize: SIZE.textSmall, fontWeight: '600', color: '#0f172a' },
  mono: { fontFamily: 'monospace', fontWeight: '700' },
  signatory: { flex: 1, alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 28 },
  signLine: {
    borderTopWidth: 1,
    borderTopColor: INK,
    paddingTop: 4,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  bold: { fontSize: SIZE.text, fontWeight: '700', color: INK, textAlign: 'right' },
  small: { fontSize: 10, fontWeight: '600', color: INK },
  footer: {
    fontSize: 10,
    color: '#6b7280',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 8,
  },
});
