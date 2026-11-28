import { Download, FileText, RefreshCw } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toAppError } from '@/api/errors';
import type { FileRecord } from '@/api/files';
import { invoicePdfPath, type Invoice } from '@/api/invoices';
import { AlertBar, DateField, SelectField, SIZE, TextField, fieldPalette } from '@/design/compact';
import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { useMasterData } from '@/features/fileLoggedIn/hooks';
import { todayIso } from '@/lib/dateInput';
import { numberToWordsIndian } from '@/lib/numberToWords';
import { downloadAndSharePdf } from '@/lib/pdf';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

import { FileRefField } from './FileRefField';
import {
  BankBox,
  CaseRow,
  CaseTable,
  INK,
  ParticularsTable,
  Rule,
  SectionTitle,
  SheetFooter,
  SheetHeader,
  SheetPaper,
  SheetTitle,
  Signatory,
  TotalRow,
  TwoCols,
} from './InvoiceSheet';
import {
  useCreateInvoice,
  useInvoiceableFiles,
  useLookupInvoiceFile,
  useTaxCalculation,
  useTaxRates,
} from './hooks';
import {
  AUTO_NUMBER_TEXT,
  DEFAULT_CASE_SOURCE,
  DEFAULT_SAC,
  isInvoiceValid,
  sacDescription,
  suggestedLoanAccount,
  suggestedMcf,
  supplierView,
  toInvoicePayload,
  whole,
} from './invoiceForm';

const LOGOS = {
  mavin: require('../../../assets/mavin_credit_logo.png') as number,
  vinayak: require('../../../assets/vinayak_associates_logo.png') as number,
};

type Buyer = { company: string; contact: string; email: string; gstin: string };
const NO_BUYER: Buyer = { company: '', contact: '', email: '', gstin: '' };

/** Invoices > Create New Invoice: the official tax-invoice sheet. GST and totals come from the server. */
export function CreateInvoice() {
  const insets = useSafeAreaInsets();
  const master = useMasterData();
  const files = useInvoiceableFiles();
  const rates = useTaxRates();
  const lookup = useLookupInvoiceFile();
  const create = useCreateInvoice();

  const firms = useMemo(() => master.data?.firms ?? [], [master.data]);
  const [firmChoice, setFirmChoice] = useState('');
  const firmId = firmChoice || (firms[0] ? String(firms[0].id) : '');
  const firm = firms.find((f) => String(f.id) === firmId);
  const supplier = supplierView(firm);

  const [fileId, setFileId] = useState('');
  const [buyer, setBuyer] = useState<Buyer>(NO_BUYER);
  const [product, setProduct] = useState('');
  const [caseSourced, setCaseSourced] = useState(DEFAULT_CASE_SOURCE);
  const [date, setDate] = useState(todayIso());
  const [reverseCharge, setReverseCharge] = useState(false);
  const [loanAccountNo, setLoanAccountNo] = useState('');
  const [mcfNo, setMcfNo] = useState('');
  const [disbursed, setDisbursed] = useState('');
  const [sac, setSac] = useState(DEFAULT_SAC);
  const [taxable, setTaxable] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Invoice | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  // Remounts the date field when the sheet is reset.
  const [resetKey, setResetKey] = useState(0);

  const readOnly = saved !== null;
  const debouncedTaxable = useDebouncedValue(taxable, 300);
  const amount = Number(debouncedTaxable);
  const calcParams =
    !readOnly && amount > 0 && sac.trim() && firmId
      ? {
          amount,
          sac: sac.trim(),
          firmId: Number(firmId),
          clientGstin: buyer.gstin.trim(),
          reverseCharge,
        }
      : null;
  const calc = useTaxCalculation(calcParams);
  const [frozen, setFrozen] = useState<typeof calc.data>(undefined);
  const tax = readOnly ? frozen : calcParams ? calc.data : undefined;

  const values = {
    fileId,
    firmId,
    loanAccountNo,
    mcfNo,
    disbursementAmount: disbursed,
    sac,
    taxableAmount: taxable,
    invoiceDate: date,
    reverseCharge,
  };
  const valid = !readOnly && isInvoiceValid(values, tax !== undefined);

  const pickFile = async (file: FileRecord) => {
    setFileId(file.id);
    setLookupError(null);
    setSaveError(null);
    try {
      const res = await lookup.mutateAsync(file.id);
      const f = res.file;
      setBuyer({
        company: f.company_name,
        contact: f.client_name,
        email: f.client_email,
        gstin: f.gst_no,
      });
      setProduct(f.product_name);
      setCaseSourced(f.source || DEFAULT_CASE_SOURCE);
      if (res.suggestedDisbursementAmount > 0)
        setDisbursed(String(res.suggestedDisbursementAmount));
      else if (f.sanction_loan_amount) setDisbursed(String(f.sanction_loan_amount));
      setLoanAccountNo((prev) => (prev.trim() ? prev : suggestedLoanAccount(f)));
      setMcfNo((prev) => (prev.trim() ? prev : suggestedMcf(f)));
    } catch (e) {
      setLookupError(toAppError(e).message || 'Failed to populate file data');
    }
  };

  const save = async () => {
    if (!valid) return;
    setSaveError(null);
    try {
      const invoice = await create.mutateAsync(toInvoicePayload(values));
      setFrozen(tax);
      setSaved(invoice);
    } catch (e) {
      setSaveError(toAppError(e).message || 'Failed to save invoice');
    }
  };

  const reset = () => {
    setFileId('');
    setBuyer(NO_BUYER);
    setProduct('');
    setCaseSourced(DEFAULT_CASE_SOURCE);
    setReverseCharge(false);
    setLoanAccountNo('');
    setMcfNo('');
    setDisbursed('');
    setTaxable('');
    setDate(todayIso());
    setResetKey((k) => k + 1);
    setSaved(null);
    setFrozen(undefined);
    setSaveError(null);
    setLookupError(null);
    setPdfError(null);
  };

  const openPdf = async (invoice: Invoice) => {
    setPdfError(null);
    const result = await downloadAndSharePdf(invoicePdfPath(invoice.id), invoice.invoice_number);
    if (!result.ok) setPdfError(result.message);
  };

  const sub = tax ? tax.taxableAmount : Number(taxable) || 0;
  const grand = tax ? tax.totalAmount : sub;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[6] }]}
      keyboardShouldPersistTaps="handled"
    >
      {saved ? (
        <AlertBar
          tone="success"
          message={`Invoice ${saved.invoice_number} saved into database! Grand Total: ${whole(saved.total_amount)} • Ready for download in standard format.`}
        />
      ) : null}
      {saveError ? <AlertBar tone="danger" message={saveError} /> : null}
      {lookupError ? <AlertBar tone="danger" message={lookupError} /> : null}
      {pdfError ? (
        <AlertBar tone="danger" message={pdfError} onDismiss={() => setPdfError(null)} />
      ) : null}

      <SheetPaper>
        <SheetHeader
          viewOnly={saved ? `View Only Mode (Saved Invoice #${saved.invoice_number})` : null}
        >
          <Image
            accessibilityLabel={supplier.logo === 'vinayak' ? 'Vinayak Associates' : 'Mavin Credit'}
            source={LOGOS[supplier.logo]}
            resizeMode="contain"
            style={styles.logo}
          />
        </SheetHeader>

        <SheetTitle />

        <TwoCols
          left={
            <>
              <TextField
                label="Invoice No."
                readOnly
                value={saved ? saved.invoice_number : AUTO_NUMBER_TEXT}
              />
              <DateField
                key={resetKey}
                label="Date"
                value={date}
                onChange={setDate}
                readOnly={readOnly}
              />
            </>
          }
          right={
            <>
              <FileRefField
                value={fileId}
                files={files.data ?? []}
                loading={files.isPending}
                readOnly={readOnly}
                onSelect={pickFile}
              />
              <View style={styles.rcmRow}>
                <Text style={styles.label}>RCM</Text>
                <RcmSwitch
                  value={saved ? saved.reverse_charge === 1 : reverseCharge}
                  disabled={readOnly}
                  onChange={setReverseCharge}
                />
              </View>
            </>
          }
        />

        <TwoCols
          left={
            <>
              <SectionTitle>Supplier -</SectionTitle>
              <SelectField
                label="Supplier"
                value={firmId}
                options={firms.map((f) => ({ value: String(f.id), label: f.firm_name }))}
                onChange={readOnly ? () => undefined : setFirmChoice}
              />
              <Text style={styles.body}>{supplier.address}</Text>
              <Text style={styles.body}>{supplier.contact}</Text>
              <Text style={styles.bold}>GSTN {supplier.gstin}</Text>
              {supplier.cin ? <Text style={styles.muted}>{supplier.cin}</Text> : null}
            </>
          }
          right={
            <>
              <SectionTitle>Buyer -</SectionTitle>
              <TextField label="Buyer Company Name" readOnly value={buyer.company} />
              <TextField label="Contact Person (optional)" readOnly value={buyer.contact} />
              <TextField label="eMail" readOnly value={buyer.email} />
              <TextField label="GSTN" readOnly value={buyer.gstin} />
            </>
          }
        />

        <Rule />

        <ParticularsTable
          particulars={
            <>
              <Text style={styles.description}>{sacDescription(sac, rates.data ?? [])}</Text>
              <CaseTable>
                <CaseRow label="Case Sourced">
                  <Text style={styles.cell}>{caseSourced}</Text>
                </CaseRow>
                <CaseRow label="Loan Account No. *">
                  <TextField
                    dense
                    label="Loan Account No."
                    readOnly={readOnly}
                    value={loanAccountNo}
                    onChangeText={setLoanAccountNo}
                  />
                </CaseRow>
                <CaseRow label="MCF No. *">
                  <TextField
                    dense
                    label="MCF No."
                    readOnly={readOnly}
                    value={mcfNo}
                    onChangeText={setMcfNo}
                  />
                </CaseRow>
                <CaseRow label="Product">
                  <Text style={styles.cell}>{product}</Text>
                </CaseRow>
                <CaseRow label="Disbursed Amount *" last>
                  <TextField
                    dense
                    label="Disbursed Amount"
                    readOnly={readOnly}
                    keyboardType="decimal-pad"
                    value={disbursed}
                    onChangeText={setDisbursed}
                  />
                </CaseRow>
              </CaseTable>
            </>
          }
          sac={
            <SelectField
              dense
              label="SAC"
              value={sac}
              options={[{ value: DEFAULT_SAC, label: DEFAULT_SAC }]}
              onChange={readOnly ? () => undefined : setSac}
            />
          }
          amount={
            <>
              <TextField
                dense
                label="Taxable Value"
                readOnly={readOnly}
                keyboardType="decimal-pad"
                value={taxable}
                onChangeText={setTaxable}
              />
              <Text style={styles.caption}>Taxable Value</Text>
            </>
          }
          totals={
            <>
              <TotalRow label="Sub- Total" value={whole(sub)} />
              {tax && !tax.isInterState ? (
                <>
                  <TotalRow label={`CGST ${tax.cgstRate}%`} value={whole(tax.cgstAmount)} />
                  <TotalRow label={`SGST ${tax.sgstRate}%`} value={whole(tax.sgstAmount)} />
                </>
              ) : (
                <TotalRow
                  label={`IGST ${tax ? tax.igstRate : 18}%`}
                  value={whole(tax ? tax.igstAmount : 0)}
                />
              )}
              <TotalRow label="Grand total" value={whole(grand)} grand />
            </>
          }
        />

        {calc.error && calcParams ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {toAppError(calc.error).message}
          </Text>
        ) : null}

        <Text style={styles.words}>
          <Text style={styles.bold}>Amount in Words: </Text>
          {numberToWordsIndian(grand)}
        </Text>

        <View style={styles.bottom}>
          <BankBox
            title={`BANK DETAILS — ${supplier.name.toUpperCase()}`}
            lines={[
              { label: 'Bank Name:', value: supplier.bank.bankName },
              { label: 'Account Name:', value: supplier.bank.accountName },
              { label: 'Account No.:', value: supplier.bank.accountNo, mono: true },
              { label: 'IFSC Code:', value: supplier.bank.ifsc, mono: true },
              { label: 'Branch:', value: supplier.bank.branch },
            ]}
          />
          <Signatory firmName={supplier.name} />
        </View>

        <SheetFooter firmName={supplier.name} />
      </SheetPaper>

      <View style={styles.actions}>
        {saved ? (
          <>
            <ActionButton
              icon={<RefreshCw size={16} color={theme.colors.textPrimary} />}
              title="New Invoice"
              onPress={reset}
            />
            <ActionButton
              icon={<Download size={16} color="#ffffff" />}
              title="Download Invoice PDF"
              primary
              green
              onPress={() => void openPdf(saved)}
            />
          </>
        ) : (
          <ActionButton
            icon={<FileText size={16} color="#ffffff" />}
            title="Save Invoice"
            primary
            disabled={!valid || create.isPending}
            onPress={() => void save()}
          />
        )}
      </View>
    </ScrollView>
  );
}

function RcmSwitch({
  value,
  disabled,
  onChange,
}: {
  value: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Reverse charge mechanism"
      style={styles.switch}
    >
      {(
        [
          ['No', false],
          ['Yes', true],
        ] as const
      ).map(([label, v]) => (
        <Pressable
          key={label}
          accessibilityRole="radio"
          accessibilityLabel={label}
          accessibilityState={{ checked: value === v, disabled }}
          disabled={disabled}
          hitSlop={6}
          onPress={() => onChange(v)}
          style={[styles.switchBtn, value === v && styles.switchOn]}
        >
          <Text style={[styles.switchText, value === v && styles.switchTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ActionButton({
  title,
  icon,
  onPress,
  primary,
  green,
  disabled,
}: {
  title: string;
  icon: ReactNode;
  onPress: () => void;
  primary?: boolean;
  green?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        primary ? (green ? styles.green : styles.primary) : styles.secondary,
        disabled && styles.disabled,
      ]}
    >
      {icon}
      <Text style={[styles.buttonText, !primary && styles.buttonTextDark]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap },
  logo: { width: 120, height: 56 },
  rcmRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: SIZE.text, fontWeight: '600', color: '#374151' },
  body: { fontSize: SIZE.textSmall, color: '#374151', lineHeight: 16 },
  bold: { fontSize: SIZE.textSmall, fontWeight: '700', color: INK },
  muted: { fontSize: SIZE.textSmall, color: '#4b5563' },
  description: {
    fontSize: SIZE.textSmall,
    color: INK,
    backgroundColor: fieldPalette.formBg,
    borderWidth: 1,
    borderColor: fieldPalette.fieldBorder,
    borderRadius: 4,
    padding: 6,
  },
  cell: { fontSize: SIZE.textSmall, color: INK, paddingHorizontal: 2, paddingVertical: 4 },
  caption: { fontSize: 10, color: '#6b7280', textAlign: 'right' },
  error: { fontSize: SIZE.textSmall, color: theme.colors.danger },
  words: { fontSize: SIZE.text, color: INK },
  bottom: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  switch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 6,
    overflow: 'hidden',
  },
  switchBtn: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#ffffff' },
  switchOn: { backgroundColor: INK },
  switchText: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  switchTextOn: { color: '#ffffff', fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 8,
    borderWidth: 1,
  },
  primary: { backgroundColor: INK, borderColor: INK },
  green: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  secondary: { backgroundColor: '#ffffff', borderColor: theme.colors.borderStrong },
  disabled: { opacity: 0.45 },
  buttonText: { fontSize: SIZE.title, fontWeight: '600', color: '#ffffff' },
  buttonTextDark: { color: theme.colors.textPrimary },
});
