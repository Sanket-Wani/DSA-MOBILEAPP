import { AlertTriangle, ArrowRight, CheckCircle2, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';

import {
  uploadStatement,
  type BankAccount,
  type StatementGap,
  type StatementOutcome,
} from '@/api/banking';
import { toAppError } from '@/api/errors';
import type { UploadPart } from '@/api/compliance';
import { AlertBar, SIZE } from '@/design/compact';
import { Button, Sheet, Text } from '@/design/components';
import { theme } from '@/design/theme';
import { pickPdf } from '@/lib/upload';

import { accountTypeLabel, formatAmount } from './logic';

type Stage =
  | { name: 'input' }
  | { name: 'duplicates'; duplicates: number; newCount: number }
  | { name: 'allDuplicates'; duplicates: number }
  | { name: 'gap'; gap: StatementGap | null }
  | { name: 'success'; imported: number; monthsUpdated: string[] };

/** The web's "Upload Bank Statement" dialog and its follow-up dialogs, as one bottom sheet. */
export function UploadStatementSheet({
  account,
  visible,
  onClose,
  onUploaded,
  onSeeTransactions,
}: {
  account: BankAccount;
  visible: boolean;
  onClose: () => void;
  /** Called after a successful import so the status grid refreshes. */
  onUploaded: () => void;
  /** First updated month ("YYYY-MM") when the owner taps See Transactions. */
  onSeeTransactions: (ym: string | undefined) => void;
}) {
  const [stage, setStage] = useState<Stage>({ name: 'input' });
  const [file, setFile] = useState<{ part: UploadPart; size: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStage({ name: 'input' });
    setFile(null);
    setError(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const run = useMutation({
    mutationFn: (skip: boolean) => {
      if (!file) throw new Error('No file');
      return uploadStatement(account.id, file.part, skip);
    },
    onSuccess: (r: StatementOutcome) => {
      if (r.kind === 'duplicates') {
        setStage({ name: 'duplicates', duplicates: r.duplicates, newCount: r.newCount });
      } else if (r.kind === 'allDuplicates') {
        setStage({ name: 'allDuplicates', duplicates: r.duplicates });
      } else if (r.kind === 'gap') {
        setStage({ name: 'gap', gap: r.gap });
      } else {
        setStage({ name: 'success', imported: r.imported, monthsUpdated: r.monthsUpdated });
        onUploaded();
      }
    },
    onError: (e) =>
      setError(toAppError(e).message || 'An error occurred while uploading the statement.'),
  });

  const choose = async () => {
    const picked = await pickPdf();
    if (!picked) return;
    if (!picked.ok) {
      setError(
        picked.message === 'Only PDF files are supported.'
          ? 'Only PDF statements are supported.'
          : picked.message,
      );
      return;
    }
    setFile({ part: picked.part, size: picked.size });
    setError(null);
  };

  const title =
    stage.name === 'input'
      ? 'Upload Bank Statement'
      : stage.name === 'duplicates'
        ? 'Duplicate Transactions Detected'
        : stage.name === 'allDuplicates'
          ? 'Statement Already Imported'
          : stage.name === 'gap'
            ? 'Missing Transactions Detected'
            : 'Bank Statement Uploaded Successfully';

  return (
    <Sheet visible={visible} title={title} onClose={close}>
      {stage.name === 'input' ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Target Bank Account:</Text>
            <Detail label="Bank" value={account.bank_name} />
            <Detail label="Account No" value={account.account_number} mono />
            <Detail label="IFSC" value={account.ifsc_code} mono />
            <Detail label="Type" value={accountTypeLabel(account.account_type)} />
          </View>
          {error ? <AlertBar tone="danger" message={error} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select Bank Statement PDF"
            onPress={() => void choose()}
            disabled={run.isPending}
            style={styles.drop}
          >
            <Upload size={28} color="#0284c7" />
            {file ? (
              <>
                <Text style={styles.dropTitle}>{file.part.name}</Text>
                <Text style={styles.dropSub}>
                  {(file.size / 1024).toFixed(1)} KB — Tap to change file
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.dropTitle}>Tap to select Bank Statement PDF</Text>
                <Text style={styles.dropSub}>
                  Supports Axis, BOB, HDFC, and ICICI Bank statements
                </Text>
              </>
            )}
          </Pressable>
          {run.isPending ? (
            <Text style={styles.processing}>
              Extracting, validating and reconciling statement transactions...
            </Text>
          ) : null}
          <Button
            title={run.isPending ? 'Processing...' : 'Upload & Process'}
            loading={run.isPending}
            disabled={!file || run.isPending}
            onPress={() => run.mutate(false)}
          />
        </>
      ) : null}

      {stage.name === 'duplicates' ? (
        <>
          <Heading icon={<AlertTriangle size={20} color="#d97706" />} bg="#fef3c7" />
          <Text style={styles.body}>
            <Text style={styles.bold}>{stage.duplicates} duplicate transactions</Text> were detected
            in the uploaded statement that already exist in this account.
          </Text>
          <Text style={styles.muted}>
            Would you like to skip the duplicate records and import only the {stage.newCount}{' '}
            genuinely new transaction(s)?
          </Text>
          {error ? <AlertBar tone="danger" message={error} /> : null}
          <Button
            title="Skip Duplicates and Upload"
            loading={run.isPending}
            disabled={run.isPending}
            onPress={() => run.mutate(true)}
          />
        </>
      ) : null}

      {stage.name === 'allDuplicates' ? (
        <>
          <Heading icon={<CheckCircle2 size={22} color="#0284c7" />} bg="#e0f2fe" />
          <Text style={styles.muted}>
            All {stage.duplicates} transactions in this statement already exist in your account. No
            new or duplicate records were added.
          </Text>
          <Button title="Okay" onPress={close} />
        </>
      ) : null}

      {stage.name === 'gap' ? (
        <>
          <Heading icon={<AlertTriangle size={20} color="#dc2626" />} bg="#fee2e2" />
          <View style={styles.gap}>
            <Text style={styles.gapTitle}>Financial Continuity Blocked:</Text>
            {stage.gap ? (
              <>
                <Text style={styles.gapText}>{stage.gap.reason}</Text>
                <Detail
                  label="Missing Date Range"
                  value={`${stage.gap.missing_from_date} to ${stage.gap.missing_to_date}`}
                />
                <Detail label="Discrepancy" value={formatAmount(stage.gap.difference)} danger />
              </>
            ) : null}
          </View>
          <Text style={styles.muted}>
            The uploaded statement has been placed into secure pending holding. Please upload the
            missing/intermediate statement spanning this date range to restore running balance
            continuity.
          </Text>
          <Button title="Okay" onPress={close} />
        </>
      ) : null}

      {stage.name === 'success' ? (
        <>
          <Heading icon={<CheckCircle2 size={24} color="#16a34a" />} bg="#dcfce7" />
          <Text style={styles.body}>
            Successfully imported <Text style={styles.bold}>{stage.imported}</Text> transactions
            into <Text style={styles.bold}>{account.bank_name}</Text>.
          </Text>
          {stage.monthsUpdated.length > 0 ? (
            <Text style={styles.updated}>
              Monthly status updated to Complete for {stage.monthsUpdated.join(', ')}.
            </Text>
          ) : null}
          <View style={styles.pair}>
            <View style={styles.pairItem}>
              <Button title="Okay" variant="secondary" onPress={close} />
            </View>
            <View style={styles.pairItem}>
              <Button
                title="See Transactions"
                onPress={() => {
                  const ym = stage.monthsUpdated[0];
                  close();
                  onSeeTransactions(ym);
                }}
              />
            </View>
          </View>
          <View style={styles.hint}>
            <ArrowRight size={12} color={theme.colors.textTertiary} />
            <Text style={styles.dropSub}>Opens the transactions of the updated month.</Text>
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

function Heading({ icon, bg }: { icon: React.ReactNode; bg: string }) {
  return <View style={[styles.badge, { backgroundColor: bg }]}>{icon}</View>;
}

function Detail({
  label,
  value,
  mono,
  danger,
}: {
  label: string;
  value: string;
  mono?: boolean;
  danger?: boolean;
}) {
  return (
    <Text style={styles.detail}>
      <Text style={styles.muted}>{label}: </Text>
      <Text style={[styles.bold, mono && styles.mono, danger && styles.danger]}>{value}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    padding: 12,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
  },
  cardTitle: { fontSize: SIZE.textSmall, fontWeight: '700', color: theme.colors.textSecondary },
  detail: { fontSize: SIZE.text },
  bold: { fontWeight: '700', color: theme.colors.textPrimary },
  mono: { fontFamily: 'monospace' },
  danger: { color: '#b91c1c' },
  muted: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  body: { fontSize: 13, color: '#334155', lineHeight: 19 },
  drop: {
    alignItems: 'center',
    gap: 4,
    padding: 18,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
  },
  dropTitle: { fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary },
  dropSub: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, textAlign: 'center' },
  processing: { fontSize: SIZE.text, color: '#0284c7', textAlign: 'center' },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  gap: {
    gap: 4,
    padding: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
  },
  gapTitle: { fontSize: SIZE.text, fontWeight: '700', color: '#7f1d1d' },
  gapText: { fontSize: SIZE.textSmall, color: '#991b1b', lineHeight: 16 },
  updated: { fontSize: SIZE.textSmall, color: '#15803d' },
  pair: { flexDirection: 'row', gap: 10 },
  pairItem: { flex: 1 },
  hint: { flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
});
