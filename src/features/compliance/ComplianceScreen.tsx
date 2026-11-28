import { Eye, FileCheck2, RefreshCw, ShieldCheck, Trash2, UploadCloud } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteComplianceDocument,
  listComplianceDocuments,
  setComplianceVerified,
  uploadComplianceDocument,
  type ComplianceDocument,
} from '@/api/compliance';
import { toAppError } from '@/api/errors';
import { AlertBar, ScrollTable, Segments, SelectField, SIZE, type Column } from '@/design/compact';
import { Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { useMasterData } from '@/features/fileLoggedIn/hooks';
import { downloadAndSharePdf } from '@/lib/pdf';
import { pickPdf } from '@/lib/upload';

import {
  ANNUAL_PERIOD,
  COMPLIANCE_CATEGORIES,
  COMPLIANCE_DOC_TYPES,
  ayLabel,
  currentFy,
  fyLabel,
  fyMonths,
  fyToAy,
  periodLabel,
  type ComplianceCategory,
  type ComplianceDocType,
} from './config';
import { DELETE_CONFIRM, FOOTNOTE, fyOptions, groupBySlot, itrFyList, slotKey } from './slots';

type Target = { category: ComplianceCategory; def: ComplianceDocType; period: string; fy: string };
type Row = { key: string; label: string; period: string; def?: ComplianceDocType };

/** More > Compliance: the repository of TDS, GST and ITR filings (upload, view, verify, delete). */
export function ComplianceScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const master = useMasterData();
  const firms = useMemo(() => master.data?.firms ?? [], [master.data]);

  const [firmChoice, setFirmChoice] = useState('');
  const [fy, setFy] = useState(currentFy());
  const [tab, setTab] = useState<ComplianceCategory>('TDS');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const firmId = firmChoice || (firms[0] ? String(firms[0].id) : '');
  const isItr = tab === 'INCOME_TAX';
  const itrFys = useMemo(() => itrFyList(), []);
  const fys = isItr ? itrFys : [fy];

  const query = useQuery({
    queryKey: ['compliance', firmId, isItr ? 'itr' : fy],
    enabled: !!firmId,
    queryFn: async () =>
      (await Promise.all(fys.map((y) => listComplianceDocuments(Number(firmId), y)))).flat(),
  });
  const slots = useMemo(() => groupBySlot(query.data ?? []), [query.data]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(t);
  }, [success]);

  const refresh = () => client.invalidateQueries({ queryKey: ['compliance'] });

  const upload = async (t: Target) => {
    const picked = await pickPdf();
    if (!picked) return;
    if (!picked.ok) {
      setError(picked.message);
      return;
    }
    setBusyKey(slotKey(t.category, t.def.key, t.period, t.fy));
    setError(null);
    try {
      await uploadComplianceDocument(
        {
          firmId: Number(firmId),
          fy: t.fy,
          category: t.category,
          documentType: t.def.key,
          period: t.period,
        },
        picked.part,
      );
      setSuccess('Document uploaded.');
    } catch (e) {
      setError(toAppError(e).message || 'Upload failed.');
    } finally {
      await refresh();
      setBusyKey(null);
    }
  };

  const verify = useMutation({
    mutationFn: (d: ComplianceDocument) => setComplianceVerified(d.id, !d.verified),
    onError: (e) => setError(toAppError(e).message),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (d: ComplianceDocument) => deleteComplianceDocument(d.id),
    onSuccess: () => setSuccess('Document removed.'),
    onError: (e) => setError(toAppError(e).message),
    onSettled: refresh,
  });

  const view = async (d: ComplianceDocument) => {
    const result = await downloadAndSharePdf(
      `/api/compliance/documents/${d.id}/file`,
      d.original_filename.replace(/\.pdf$/i, ''),
    );
    if (!result.ok) setError(result.message);
  };
  const confirmDelete = (d: ComplianceDocument) =>
    Alert.alert('Delete document', DELETE_CONFIRM, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(d) },
    ]);

  const busyDoc = (id: number) =>
    (verify.isPending && verify.variables?.id === id) ||
    (remove.isPending && remove.variables?.id === id);

  const cell = (category: ComplianceCategory, def: ComplianceDocType, period: string, cfy = fy) => {
    const key = slotKey(category, def.key, period, cfy);
    const docs = slots.get(key) ?? [];
    const uploading = busyKey === key;
    return (
      <View style={styles.cell}>
        {docs.map((d) => (
          <DocFile
            key={d.id}
            doc={d}
            busy={busyDoc(d.id)}
            onView={() => void view(d)}
            onVerify={() => verify.mutate(d)}
            onDelete={() => confirmDelete(d)}
          />
        ))}
        {docs.length === 0 || def.multiple ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={def.multiple ? 'Add multiple documents' : 'Upload document'}
            accessibilityState={{ busy: uploading, disabled: uploading }}
            disabled={uploading}
            onPress={() => void upload({ category, def, period, fy: cfy })}
            style={[styles.drop, uploading && styles.dim]}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={theme.colors.textSecondary} />
            ) : (
              <UploadCloud size={14} color={theme.colors.textSecondary} />
            )}
            <Text style={styles.dropText}>
              {uploading ? 'Uploading…' : def.multiple ? 'Add Multiple' : 'Upload'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const col = (title: string, width: number, render: (r: Row) => ReactNode): Column<Row> => ({
    key: title,
    title,
    width,
    render,
  });
  const label = (r: Row) => <Text style={styles.bold}>{r.label}</Text>;
  const annualDefs = (category: ComplianceCategory): Row[] =>
    COMPLIANCE_DOC_TYPES[category]
      .filter((d) => d.scope === 'annual')
      .map((d) => ({ key: d.key, label: d.label, period: ANNUAL_PERIOD, def: d }));

  const monthlyTable = (category: ComplianceCategory) => {
    const defs = COMPLIANCE_DOC_TYPES[category].filter((d) => d.scope === 'monthly');
    const rows: Row[] = fyMonths(fy).map((m) => ({
      key: m.period,
      label: periodLabel(m.period),
      period: m.period,
    }));
    return (
      <ScrollTable
        columns={[
          col('Month', 90, label),
          ...defs.map((d) => col(d.label, 132, (r) => cell(category, d, r.period))),
        ]}
        rows={rows}
        rowKey={(r) => r.key}
      />
    );
  };

  const annualTable = (category: ComplianceCategory) => (
    <ScrollTable
      columns={[
        col('Document', 130, label),
        col('File & Status', 150, (r) => (r.def ? cell(category, r.def, ANNUAL_PERIOD) : null)),
      ]}
      rows={annualDefs(category)}
      rowKey={(r) => r.key}
    />
  );

  const itrTable = () => (
    <ScrollTable
      columns={[
        col('Document', 130, label),
        ...itrFys.map((y) =>
          col(ayLabel(fyToAy(y)), 132, (r) =>
            r.def ? cell('INCOME_TAX', r.def, ANNUAL_PERIOD, y) : null,
          ),
        ),
      ]}
      rows={annualDefs('INCOME_TAX')}
      rowKey={(r) => r.key}
    />
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Compliance
        </Text>
        <Text style={styles.subtitle}>
          Repository of TDS, GST and ITR filings with upload and verification status.
        </Text>
      </View>

      {success ? (
        <AlertBar tone="success" message={success} onDismiss={() => setSuccess(null)} />
      ) : null}
      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}

      <Segments
        tabs={COMPLIANCE_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
        active={tab}
        onChange={setTab}
      />
      <View style={styles.controls}>
        <SelectField
          label="Select Firm"
          value={firmId}
          options={firms.map((f) => ({ value: String(f.id), label: f.firm_name }))}
          onChange={setFirmChoice}
        />
        {!isItr ? (
          <SelectField
            label="Select Financial Year"
            value={fy}
            options={fyOptions().map((y) => ({ value: y, label: fyLabel(y) }))}
            onChange={setFy}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh"
          onPress={() => void refresh()}
          hitSlop={12}
          style={styles.refresh}
        >
          <RefreshCw size={15} color={theme.colors.textSecondary} />
        </Pressable>
      </View>

      <StateView
        isLoading={master.isPending || (!!firmId && query.isPending)}
        error={master.error ?? query.error}
        onRetry={() => {
          void master.refetch();
          void query.refetch();
        }}
      >
        {tab === 'TDS' ? monthlyTable('TDS') : null}
        {tab === 'GST' ? (
          <>
            {monthlyTable('GST')}
            <Text accessibilityRole="header" style={styles.section}>
              Annual Filings &amp; Reconciliation
            </Text>
            {annualTable('GST')}
          </>
        ) : null}
        {tab === 'INCOME_TAX' ? itrTable() : null}
      </StateView>

      <View style={styles.footnote}>
        <FileCheck2 size={13} color={theme.colors.textTertiary} />
        <Text style={styles.footText}>{FOOTNOTE}</Text>
      </View>
    </ScrollView>
  );
}

function DocFile({
  doc,
  busy,
  onView,
  onVerify,
  onDelete,
}: {
  doc: ComplianceDocument;
  busy: boolean;
  onView: () => void;
  onVerify: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.file}>
      <Text style={doc.verified ? styles.badgeVerified : styles.badge}>
        {doc.verified ? 'Verified' : 'Uploaded'}
      </Text>
      <View style={styles.icons}>
        <IconButton
          label="View"
          onPress={onView}
          icon={<Eye size={13} color={theme.colors.textPrimary} />}
        />
        <IconButton
          label={doc.verified ? 'Remove verification' : 'Verify'}
          onPress={onVerify}
          disabled={busy}
          active={doc.verified}
          icon={
            <ShieldCheck size={13} color={doc.verified ? '#15803d' : theme.colors.textPrimary} />
          }
        />
        <IconButton
          label="Delete"
          onPress={onDelete}
          disabled={busy}
          icon={<Trash2 size={13} color="#b91c1c" />}
        />
      </View>
    </View>
  );
}

function IconButton({
  label,
  icon,
  onPress,
  disabled,
  active,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={[styles.icon, active && styles.iconActive, disabled && styles.dim]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 2 },
  title: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  controls: { gap: 10 },
  refresh: { alignSelf: 'flex-start', padding: 8 },
  section: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 6 },
  bold: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  cell: { gap: 6 },
  file: { gap: 4 },
  badge: {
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
  badgeVerified: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '600',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  icons: { flexDirection: 'row', gap: 8 },
  icon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  iconActive: { backgroundColor: '#dcfce7', borderColor: '#86efac' },
  drop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderStrong,
  },
  dropText: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  dim: { opacity: 0.5 },
  footnote: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  footText: { flex: 1, fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
});
