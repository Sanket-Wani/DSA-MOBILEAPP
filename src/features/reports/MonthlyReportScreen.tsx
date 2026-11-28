import { Download, FileSpreadsheet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';

import { toAppError } from '@/api/errors';
import type { ReportParams } from '@/api/reports';
import { AlertBar, SelectField, SIZE } from '@/design/compact';
import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { useMasterData } from '@/features/fileLoggedIn/hooks';
import { shareTextFile } from '@/lib/shareFile';

import { reportFileName } from './csv';
import { MONTHS, YEARS, currentPeriod, monthLabel } from './periods';

/** What differs between the monthly reports (GST, TDS); everything else is shared. */
export type ReportConfig<R> = {
  title: string;
  subtitle: string;
  /** File name prefix, e.g. `GST`. */
  prefix: string;
  load: (params: ReportParams) => Promise<R>;
  count: (report: R) => number;
  cards: (
    report: R,
  ) => { label: string; value: string; note?: string; tone?: 'success' | 'warning' }[];
  empty: { title: string; message: string };
  /** The CSV text for the export. */
  csv: (report: R) => string;
};

const EXPORT_ERROR = 'Could not share the report file on this device.';

/** A monthly statutory report: Firm / Month / Year filters, View Report, summary cards, export. */
export function MonthlyReportScreen<R>({ config }: { config: ReportConfig<R> }) {
  const insets = useSafeAreaInsets();
  const master = useMasterData();
  const firms = useMemo(() => master.data?.firms ?? [], [master.data]);

  const [firmChoice, setFirmChoice] = useState('');
  const [month, setMonth] = useState(currentPeriod().month);
  const [year, setYear] = useState(currentPeriod().year);
  const firmId = firmChoice || (firms[0] ? String(firms[0].id) : '');

  const [searched, setSearched] = useState(false);
  const [missing, setMissing] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const run = useMutation({ mutationFn: (p: ReportParams) => config.load(p) });
  const report = run.data;
  const hasRows = report !== undefined && config.count(report) > 0;

  const view = () => {
    if (!firmId) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setSearched(true);
    setExportError(null);
    run.mutate({ firmId, year, month });
  };

  const exportCsv = async () => {
    if (!report || !hasRows) return;
    setExportError(null);
    const firm = firms.find((f) => String(f.id) === firmId)?.firm_name || 'Firm';
    const result = await shareTextFile({
      fileName: reportFileName(config.prefix, firm, year, month),
      content: config.csv(report),
      mimeType: 'text/csv',
      uti: 'public.comma-separated-values-text',
    });
    if (!result.ok) setExportError(EXPORT_ERROR);
  };

  const failure = run.error ? toAppError(run.error).message : null;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>
            {config.title}
          </Text>
          <Text style={styles.subtitle}>{config.subtitle}</Text>
        </View>
        {searched && hasRows ? (
          <ExportButton label="Export to Excel" onPress={() => void exportCsv()} />
        ) : null}
      </View>

      <View style={styles.panel}>
        <SelectField
          label="Firm *"
          value={firmId}
          options={[
            { value: '', label: '-- Select Firm --' },
            ...firms.map((f) => ({ value: String(f.id), label: f.firm_name })),
          ]}
          onChange={setFirmChoice}
        />
        <SelectField label="Month *" value={month} options={MONTHS} onChange={setMonth} />
        <SelectField label="Year *" value={year} options={YEARS} onChange={setYear} />
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View Report"
            accessibilityState={{ disabled: run.isPending, busy: run.isPending }}
            disabled={run.isPending}
            onPress={view}
            style={[styles.primary, run.isPending && styles.busy]}
          >
            <FileSpreadsheet size={SIZE.icon + 2} color="#ffffff" />
            <Text style={styles.primaryText}>{run.isPending ? 'Loading…' : 'View Report'}</Text>
          </Pressable>
          {searched && hasRows ? (
            <ExportButton label="Export in Excel Format" onPress={() => void exportCsv()} />
          ) : null}
        </View>
      </View>

      {missing ? (
        <AlertBar tone="danger" message="Please select Firm, Year, and Month to view the report." />
      ) : null}
      {failure ? <AlertBar tone="danger" message={failure} /> : null}
      {exportError ? (
        <AlertBar tone="danger" message={exportError} onDismiss={() => setExportError(null)} />
      ) : null}

      {report !== undefined
        ? config.cards(report).map((c) => (
            <View key={c.label} style={styles.card}>
              <Text style={styles.cardLabel}>{c.label}</Text>
              <Text
                style={[
                  styles.cardValue,
                  c.tone === 'success' && styles.success,
                  c.tone === 'warning' && styles.warning,
                ]}
              >
                {c.value}
              </Text>
              {c.note ? <Text style={styles.cardNote}>{c.note}</Text> : null}
            </View>
          ))
        : null}

      {searched && report !== undefined && !hasRows && !failure ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{config.empty.title}</Text>
          <Text style={styles.emptyMessage}>{config.empty.message}</Text>
        </View>
      ) : null}

      {searched && report !== undefined ? (
        <Text style={styles.period}>
          {monthLabel(month)} {year}
        </Text>
      ) : null}
    </ScrollView>
  );
}

function ExportButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.secondary}
    >
      <Download size={SIZE.icon + 2} color={theme.colors.textPrimary} />
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' },
  headerText: { flex: 1, minWidth: 200, gap: 2 },
  title: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  panel: {
    gap: 14,
    padding: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: theme.colors.actionPrimary,
  },
  busy: { opacity: 0.6 },
  primaryText: { color: '#ffffff', fontSize: SIZE.title, fontWeight: '600' },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
  },
  secondaryText: { color: theme.colors.textPrimary, fontSize: SIZE.text, fontWeight: '500' },
  card: {
    padding: 14,
    gap: 2,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  cardLabel: { fontSize: SIZE.textSmall, fontWeight: '500', color: theme.colors.textSecondary },
  cardValue: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  success: { color: theme.colors.success },
  warning: { color: theme.colors.warning },
  cardNote: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  empty: {
    padding: 28,
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  emptyTitle: { fontSize: SIZE.title + 1, fontWeight: '600', color: theme.colors.textPrimary },
  emptyMessage: { fontSize: SIZE.text, color: theme.colors.textSecondary, textAlign: 'center' },
  period: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary, textAlign: 'center' },
});
